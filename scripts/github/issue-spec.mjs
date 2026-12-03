import { REPOSITORY } from './gh.mjs';

export const SPEC_COMMENT_MARKER = '<!-- issue-spec-lint -->';
export const SPEC_COMMENT_AUTHOR = 'github-actions[bot]';
export const CONTRACT_EFFECTIVE_AT = '2026-12-03T09:53:11Z';
export const NATIVE_METADATA_EFFECTIVE_AT = '2026-12-03T10:35:59Z';

const MANAGEMENT_HEADINGS = ['Khu vực', 'Milestone', 'Priority', 'Effort'];

const DONE_HEADING = 'Xong khi nào';
const OPEN_QUESTIONS_HEADING = 'Câu hỏi mở';
const REFINE_PLACEHOLDER = 'Người nhận bổ sung mục này trước khi chuyển issue sang Ready.';

const REQUIRED_SECTIONS = {
  task: [
    'Mục tiêu',
    'Bối cảnh',
    'Chạm / Không chạm',
    'Việc cần làm',
    DONE_HEADING,
    'Lệnh kiểm',
    'Không được làm',
    OPEN_QUESTIONS_HEADING,
  ],
  bug: [
    'Bối cảnh và các bước tái hiện',
    'Mong đợi và thực tế',
    DONE_HEADING,
    OPEN_QUESTIONS_HEADING,
  ],
  feature: ['Bối cảnh', 'Kết quả người dùng nhận được', DONE_HEADING, OPEN_QUESTIONS_HEADING],
  research: [
    'Câu hỏi nghiên cứu',
    'Bối cảnh và baseline',
    'Phương án',
    'Phương pháp đo',
    'Tiêu chí đánh giá',
    DONE_HEADING,
    'Không được làm',
    OPEN_QUESTIONS_HEADING,
  ],
  decision: ['Tình huống', 'Các lựa chọn và hệ quả', DONE_HEADING],
};

const NEGATIVE_CASE_PROFILES = new Set(['task', 'bug', 'feature']);
const COMMENT_PAGE_SIZE = 100;

const CRITERION_LINE = /^\s*[-*]\s+(?:\[[ xX]\]\s+)?(AC-\d+)\b\s*(.*)$/;
const CHECK_LINE = /^\s*Kiểm:\s*(.*)$/;
const INLINE_CHECK = /\s*Kiểm:\s*/;

function* bodyLines(body) {
  let fence = null;
  for (const line of String(body ?? '').split(/\r?\n/)) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (marker && (fence === null || marker.startsWith(fence))) {
      fence = fence === null ? marker : null;
      yield { line, heading: null };
      continue;
    }
    const match = fence === null ? line.match(/^#{2,3}\s+(.+?)\s*$/) : null;
    yield { line, heading: match?.[1] ?? null };
  }
}

export function parseSections(body) {
  const sections = new Map();
  let heading = null;
  let lines = [];
  const flush = () => {
    if (heading !== null && !sections.has(heading)) sections.set(heading, lines.join('\n').trim());
  };
  for (const { line, heading: next } of bodyLines(body)) {
    if (next !== null) {
      flush();
      heading = next;
      lines = [];
    } else if (heading !== null) {
      lines.push(line);
    }
  }
  flush();
  return sections;
}

export function parseAcceptanceCriteria(body) {
  const section = parseSections(body).get(DONE_HEADING) ?? '';
  const criteria = [];
  for (const line of section.split('\n')) {
    const criterion = line.match(CRITERION_LINE);
    if (criterion) {
      const [text, check] = criterion[2].split(INLINE_CHECK);
      criteria.push({
        id: criterion[1],
        text: text.trim(),
        check: check?.trim() || null,
        negative: /ca âm/i.test(criterion[2]),
      });
      continue;
    }
    const check = line.match(CHECK_LINE);
    const last = criteria.at(-1);
    if (check && last && !last.check) last.check = check[1].trim() || null;
  }
  return criteria;
}

function headingCounts(body) {
  const counts = new Map();
  for (const { heading } of bodyLines(body)) {
    if (heading !== null) counts.set(heading, (counts.get(heading) ?? 0) + 1);
  }
  return counts;
}

function createdBefore(issue, moment) {
  return !issue.created_at || Date.parse(issue.created_at) < Date.parse(moment);
}

function typeName(type) {
  return typeof type === 'string' ? type : (type?.name ?? '');
}

export function detectProfile(issue) {
  const sections = parseSections(issue.body);
  const type = typeName(issue.type);
  const hasCriteria = parseAcceptanceCriteria(issue.body).length > 0;
  const isDecision = sections.has('Các lựa chọn và hệ quả');
  const legacy =
    createdBefore(issue, CONTRACT_EFFECTIVE_AT) &&
    !sections.has(OPEN_QUESTIONS_HEADING) &&
    !(isDecision && hasCriteria);
  if (legacy) return 'legacy';
  if (type === 'Bug') return 'bug';
  if (type === 'Feature') return 'feature';
  if (sections.has('Câu hỏi nghiên cứu')) return 'research';
  if (isDecision) return 'decision';
  return 'task';
}

function isPlaceholder(content) {
  const text = content.trim();
  if (!text || text === '_No response_') return true;
  if (text.includes(REFINE_PLACEHOLDER)) return true;
  return text
    .split('\n')
    .every((line) => /^\s*(?:[-*]\s*(?:\[[ xX]\]\s*)?)?(?:\.\.\.|…)\s*$/.test(line));
}

function isEllipsis(text) {
  return /^(?:\.\.\.|…)?$/.test(text.trim());
}

function hasOpenQuestions(content) {
  const text = content.trim();
  if (!/^không\b/i.test(text)) return true;
  return text.includes('?') || /^\s*(?:[-*+]|\d+[.)])\s+/m.test(text);
}

export function lintIssueSpec(issue) {
  const profile = detectProfile(issue);
  if (profile === 'legacy') {
    return {
      profile,
      findings: [
        {
          rule: 'SPEC-00',
          level: 'info',
          message: 'Written before ADR-0046; refine it with the issue forms when it is planned.',
        },
      ],
    };
  }

  const sections = parseSections(issue.body);
  const findings = [];
  const add = (rule, level, message) => findings.push({ rule, level, message });

  const headings = headingCounts(issue.body);
  for (const [heading, count] of headings) {
    if (count > 1) add('SPEC-09', 'error', `Section "${heading}" appears ${count} times.`);
  }
  if (!createdBefore(issue, NATIVE_METADATA_EFFECTIVE_AT)) {
    for (const heading of MANAGEMENT_HEADINGS.filter((name) => headings.has(name))) {
      add(
        'SPEC-10',
        'error',
        `Section "${heading}" is management metadata; set it in the issue sidebar and remove it from the body (ADR-0047).`,
      );
    }
  }
  for (const heading of REQUIRED_SECTIONS[profile]) {
    if (!sections.has(heading)) add('SPEC-01', 'error', `Missing section "${heading}".`);
    else if (isPlaceholder(sections.get(heading)))
      add('SPEC-02', 'error', `Section "${heading}" is empty or still a placeholder.`);
  }

  const criteria = parseAcceptanceCriteria(issue.body);
  if (criteria.length === 0) {
    add('SPEC-03', 'error', 'Section "Xong khi nào" has no AC-1 style criterion.');
  }
  const seen = new Set();
  for (const criterion of criteria) {
    if (seen.has(criterion.id)) add('SPEC-04', 'error', `${criterion.id} is duplicated.`);
    seen.add(criterion.id);
  }
  for (const criterion of criteria) {
    if (isEllipsis(criterion.text.replace(/\(ca âm\)/i, ''))) {
      add('SPEC-08', 'error', `${criterion.id} has no observable condition and result.`);
    }
    if (!criterion.check || isEllipsis(criterion.check)) {
      add('SPEC-05', 'error', `${criterion.id} has no "Kiểm:" line.`);
    }
  }
  if (
    NEGATIVE_CASE_PROFILES.has(profile) &&
    criteria.length > 0 &&
    !criteria.some((criterion) => criterion.negative)
  ) {
    add(
      'SPEC-06',
      'warning',
      'No negative case; a behaviour change needs at least one "ca âm" criterion.',
    );
  }

  const openQuestions = sections.get(OPEN_QUESTIONS_HEADING);
  if (
    openQuestions !== undefined &&
    !isPlaceholder(openQuestions) &&
    hasOpenQuestions(openQuestions)
  ) {
    add(
      'SPEC-07',
      'error',
      'Section "Câu hỏi mở" still has unanswered questions; the issue is not ready.',
    );
  }

  return { profile, findings };
}

export function renderSpecComment(result) {
  const reported = result.findings.filter((finding) => finding.level !== 'info');
  if (reported.length === 0) return null;
  const label = { error: 'Error', warning: 'Warning' };
  return [
    SPEC_COMMENT_MARKER,
    '**Issue specification format check** against [ADR-0046](../blob/staging/docs/decisions/ADR-0046-issue-execution-contract.md)',
    '',
    ...reported.map(
      (finding) => `- ${label[finding.level]} \`${finding.rule}\`: ${finding.message}`,
    ),
    '',
    'This is a format check, not a business review. Edit the issue body; this comment updates itself and is removed once the findings are fixed.',
  ].join('\n');
}

export async function syncSpecComment(number, result, { apiRequest }) {
  const issuePath = `repos/${REPOSITORY}/issues`;
  let existing;
  for (let page = 1; !existing; page += 1) {
    const comments =
      (await apiRequest(
        'GET',
        `${issuePath}/${number}/comments?per_page=${COMMENT_PAGE_SIZE}&page=${page}`,
      )) ?? [];
    existing = comments.find(
      (comment) =>
        comment.user?.login === SPEC_COMMENT_AUTHOR &&
        String(comment.body ?? '').startsWith(SPEC_COMMENT_MARKER),
    );
    if (comments.length < COMMENT_PAGE_SIZE) break;
  }
  const body = renderSpecComment(result);
  if (body === null) {
    if (existing) await apiRequest('DELETE', `${issuePath}/comments/${existing.id}`);
    return;
  }
  if (!existing) {
    await apiRequest('POST', `${issuePath}/${number}/comments`, { body });
  } else if (existing.body !== body) {
    await apiRequest('PATCH', `${issuePath}/comments/${existing.id}`, { body });
  }
}
