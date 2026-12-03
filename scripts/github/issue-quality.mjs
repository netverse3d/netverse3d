import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { ISSUE_FIELD_CATALOG } from './backlog.mjs';
import { api, graphql, listIssues, REPOSITORY } from './gh.mjs';
import { lintIssueSpec, syncSpecComment } from './issue-spec.mjs';

const issueTypes = new Set(['Feature', 'Task', 'Bug']);
const priorityValues = new Set(['Urgent', 'High', 'Medium', 'Low']);
const effortValues = new Set(['High', 'Medium', 'Low']);

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function singleSelectError(fields, fieldName, allowedValues, required) {
  const value = text(fields[fieldName]);
  if (!value) return required ? `${fieldName} is required` : null;
  return allowedValues.has(value) ? null : `${fieldName} has unsupported value: ${value}`;
}

export function validateIssueMetadata(
  issue,
  { ready = false, allowedAreaLabels, allowedMilestones } = {},
) {
  const errors = [];
  const type = text(typeof issue.type === 'string' ? issue.type : issue.type?.name);
  const labels = Array.isArray(issue.labels)
    ? issue.labels.map((label) => text(typeof label === 'string' ? label : label?.name))
    : [];
  const areaLabels = labels.filter((label) => label.startsWith('area:') && label.length > 5);
  const milestone = text(
    typeof issue.milestone === 'string' ? issue.milestone : issue.milestone?.title,
  );
  const fields = issue.fields && typeof issue.fields === 'object' ? issue.fields : {};

  if (!issueTypes.has(type))
    errors.push(type ? `Type has unsupported value: ${type}` : 'Type is required');
  if (areaLabels.length !== 1) errors.push('exactly one area:* label is required');
  else if (allowedAreaLabels && !allowedAreaLabels.has(areaLabels[0]))
    errors.push(`area label has unsupported value: ${areaLabels[0]}`);
  if (!milestone) errors.push('Milestone is required');
  else if (allowedMilestones && !allowedMilestones.has(milestone))
    errors.push(`Milestone has unsupported value: ${milestone}`);

  const priorityError = singleSelectError(fields, 'Priority', priorityValues, true);
  if (priorityError) errors.push(priorityError);

  const effortError = singleSelectError(fields, 'Effort', effortValues, type !== 'Feature');
  if (effortError) errors.push(effortError);

  if (ready) {
    const assignees = Array.isArray(issue.assignees)
      ? issue.assignees.filter((assignee) =>
          text(typeof assignee === 'string' ? assignee : assignee?.login),
        ).length
      : 0;
    if (assignees === 0) errors.push('Assignees are required before Ready');
    if (!text(fields['Start date'])) errors.push('Start date is required before Ready');
    if (!text(fields['Target date'])) errors.push('Target date is required before Ready');
  }

  return errors;
}

function issueLabelNames(labels) {
  return Array.isArray(labels)
    ? labels.map((label) => (typeof label === 'string' ? label : text(label?.name))).filter(Boolean)
    : [];
}

export const ISSUE_FIELD_QUERY = `query($issueId: ID!) {
  node(id: $issueId) {
    ... on Issue {
      issueFieldValues(first: 50) {
        nodes {
          ... on IssueFieldSingleSelectValue {
            name
            field { ... on IssueFieldSingleSelect { name } }
          }
          ... on IssueFieldDateValue {
            value
            field { ... on IssueFieldDate { name } }
          }
        }
      }
    }
  }
}`;

export function loadIssueFieldData(issueId) {
  const metadata = graphql(ISSUE_FIELD_QUERY, { issueId });
  const values = Object.fromEntries(
    (metadata.node.issueFieldValues?.nodes ?? [])
      .filter((value) => value.field?.name)
      .map((value) => [value.field.name, value.name ?? value.value]),
  );
  return { fields: ISSUE_FIELD_CATALOG, values };
}

export function parseIssueFieldValues(values) {
  return Object.fromEntries(
    values
      .map((field) => [
        field.issue_field_name,
        field.data_type === 'single_select' ? field.single_select_option?.name : field.value,
      ])
      .filter(([name, value]) => name && value !== undefined && value !== null),
  );
}

export function planIssueAudit(issues, { areaLabels = [], milestones = [] } = {}) {
  const areas = new Set(areaLabels);
  const milestoneTitles = new Set(milestones);
  const audited = issues.map((issue) => {
    const errors = validateIssueMetadata(issue, {
      allowedAreaLabels: areas,
      allowedMilestones: milestoneTitles,
    });
    const labels = issueLabelNames(issue.labels);
    return {
      number: issue.number,
      errors,
      hasTriage: labels.includes('needs-triage'),
      labels,
    };
  });
  const changes = audited.flatMap((issue) => {
    if (issue.errors.length > 0 && !issue.hasTriage) {
      return [
        {
          number: issue.number,
          action: 'add',
          labels: [...issue.labels, 'needs-triage'],
        },
      ];
    }
    if (issue.errors.length === 0 && issue.hasTriage) {
      return [
        {
          number: issue.number,
          action: 'remove',
          labels: issue.labels.filter((label) => label !== 'needs-triage'),
        },
      ];
    }
    return [];
  });
  return { issues: audited, changes };
}

export async function runIssueAudit(
  issues,
  { apply = false, areaLabels = [], milestones = [], apiRequest = api, onPreview = () => {} } = {},
) {
  const report = planIssueAudit(issues, { areaLabels, milestones });
  onPreview(report);
  if (apply) {
    for (const change of report.changes) {
      await apiRequest('PATCH', `repos/${REPOSITORY}/issues/${change.number}`, {
        labels: change.labels,
      });
    }
  }
  return report;
}

function loadAreaLabels() {
  const catalog = parse(readFileSync('docs/catalog.yaml', 'utf8'));
  return [
    ...catalog.components.map((component) => `area:${component.id}`),
    'area:docs',
    'area:infra',
  ];
}

function loadMilestoneTitles() {
  return parse(readFileSync('docs/requirements/milestones.yaml', 'utf8')).milestones.map(
    (milestone) => milestone.title,
  );
}

export async function triageIssue(issue, { areaLabels, milestones, apiRequest }) {
  const report = await runIssueAudit([issue], { apply: true, areaLabels, milestones, apiRequest });
  return report.issues[0];
}

async function triageOneIssue(number) {
  const issue = api('GET', `repos/${REPOSITORY}/issues/${number}`);
  const fields = loadIssueFieldData(issue.node_id).values;
  const result = await triageIssue(
    { ...issue, fields },
    {
      areaLabels: loadAreaLabels(),
      milestones: loadMilestoneTitles(),
      apiRequest: async (...args) => api(...args),
    },
  );
  console.log(
    result.errors.length > 0
      ? `#${number} needs-triage: ${result.errors.join('; ')}`
      : `#${number}: native metadata complete`,
  );
}

async function checkIssueSpec(number) {
  const issue = api('GET', `repos/${REPOSITORY}/issues/${number}`);
  const result = lintIssueSpec(issue);
  await syncSpecComment(number, result, { apiRequest: async (...args) => api(...args) });
  for (const finding of result.findings) {
    console.log(
      `#${number} ${result.profile} ${finding.rule} ${finding.level}: ${finding.message}`,
    );
  }
  if (result.findings.length === 0)
    console.log(`#${number} ${result.profile}: specification format ok`);
}

function printAudit(report, apply) {
  for (const issue of report.issues) {
    if (issue.errors.length > 0) {
      console.log(`#${issue.number}: ${issue.errors.join('; ')}`);
    }
  }
  for (const change of report.changes) {
    console.log(
      `Preview #${change.number}: ${change.action === 'add' ? 'add' : 'remove'} needs-triage`,
    );
  }
  const invalid = report.issues.filter((issue) => issue.errors.length > 0).length;
  const result = apply
    ? 'apply enabled; changes follow this preview'
    : 'read-only; no changes applied';
  console.log(
    `Audit: ${report.issues.length} open issues, ${invalid} with missing metadata, ${report.changes.length} label updates; ${result}.`,
  );
}

async function auditOpenIssues(apply) {
  const areaLabels = loadAreaLabels();
  const milestones = loadMilestoneTitles();
  const issues = listIssues('open').map((issue) => ({
    ...issue,
    fields: parseIssueFieldValues(
      api('GET', `repos/${REPOSITORY}/issues/${issue.number}/issue-field-values`),
    ),
  }));
  const report = await runIssueAudit(issues, {
    apply,
    areaLabels,
    milestones,
    onPreview: (report) => printAudit(report, apply),
  });
  if (apply) console.log(`Applied ${report.changes.length} label updates.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--audit')) {
    await auditOpenIssues(process.argv.includes('--apply'));
  } else if (process.argv.includes('--apply')) {
    throw new Error('Usage: node scripts/github/issue-quality.mjs --audit [--apply]');
  } else if (process.argv.includes('--spec')) {
    const number = Number(process.argv[process.argv.indexOf('--spec') + 1]);
    if (!Number.isInteger(number) || number < 1) {
      throw new Error('Usage: node scripts/github/issue-quality.mjs --spec <issue-number>');
    }
    await checkIssueSpec(number);
  } else if (process.argv.includes('--triage')) {
    const number = Number(process.argv[process.argv.indexOf('--triage') + 1]);
    if (!Number.isInteger(number) || number < 1) {
      throw new Error('Usage: node scripts/github/issue-quality.mjs --triage <issue-number>');
    }
    await triageOneIssue(number);
  } else {
    throw new Error(
      'Usage: node scripts/github/issue-quality.mjs --triage <issue-number> | --spec <issue-number> | --audit [--apply]',
    );
  }
}
