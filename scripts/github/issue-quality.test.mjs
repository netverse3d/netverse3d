import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';
import { ISSUE_FIELD_CATALOG, issueFieldInputs } from './backlog.mjs';
import {
  ISSUE_FIELD_QUERY,
  parseIssueFieldValues,
  planIssueAudit,
  runIssueAudit,
  triageIssue,
  validateIssueMetadata,
} from './issue-quality.mjs';

function issue(overrides = {}) {
  return {
    type: 'Task',
    labels: ['area:infra'],
    milestone: 'M0 · Nền móng',
    fields: { Priority: 'High', Effort: 'Medium' },
    assignees: [],
    ...overrides,
  };
}

test('issue đủ metadata hợp lệ', () => {
  assert.deepEqual(validateIssueMetadata(issue()), []);
});

test('báo tất cả metadata bắt buộc đang thiếu', () => {
  assert.deepEqual(
    validateIssueMetadata(issue({ type: '', labels: [], milestone: '', fields: {} })),
    [
      'Type is required',
      'exactly one area:* label is required',
      'Milestone is required',
      'Priority is required',
      'Effort is required',
    ],
  );
});

test('chỉ chấp nhận đúng một nhãn area', () => {
  assert.deepEqual(validateIssueMetadata(issue({ labels: ['area:infra', 'area:media'] })), [
    'exactly one area:* label is required',
  ]);
});

test('từ chối lựa chọn Priority và Effort ngoài danh mục', () => {
  assert.deepEqual(validateIssueMetadata(issue({ fields: { Priority: 'P1', Effort: 'XL' } })), [
    'Priority has unsupported value: P1',
    'Effort has unsupported value: XL',
  ]);
});

test('issue Feature không bắt buộc có Effort', () => {
  assert.deepEqual(
    validateIssueMetadata(issue({ type: 'Feature', fields: { Priority: 'High' } })),
    [],
  );
});

const METADATA_EVENTS = [
  'opened',
  'edited',
  'labeled',
  'unlabeled',
  'milestoned',
  'demilestoned',
  'typed',
  'untyped',
  'field_added',
  'field_removed',
];

const TRIAGE_OPTIONS = { areaLabels: ['area:infra', 'area:ui'], milestones: ['M0 · Nền móng'] };

const STALE_BODY = [
  '### Khu vực',
  '',
  'area:ui',
  '',
  '### Milestone',
  '',
  'M1 · Giao diện và Identity',
  '',
  '### Priority',
  '',
  'Medium',
  '',
  '### Effort',
  '',
  'Low',
].join('\n');

function recorder() {
  const calls = [];
  return { calls, apiRequest: async (...args) => calls.push(args) };
}

test('workflow nghe mọi sự kiện đổi metadata và chỉ nhận quyền ghi issue', () => {
  const workflow = parse(readFileSync('.github/workflows/issue-quality.yml', 'utf8'));
  assert.deepEqual(workflow.on.issues.types, METADATA_EVENTS);
  assert.deepEqual(workflow.permissions, { contents: 'read', issues: 'write' });
  const runs = workflow.jobs.sync.steps.map((step) => step.run ?? '');
  assert.ok(runs.some((run) => run.includes('issue-quality.mjs --triage')));
  assert.ok(!runs.some((run) => run.includes('--sync')));
});

test('sửa thân issue có metadata khác thanh bên không ghi gì lên GitHub', async () => {
  const { calls, apiRequest } = recorder();
  const result = await triageIssue(
    { number: 15, body: STALE_BODY, ...issue({ fields: { Priority: 'High', Effort: 'Medium' } }) },
    { ...TRIAGE_OPTIONS, apiRequest },
  );
  assert.deepEqual(result.errors, []);
  assert.deepEqual(calls, []);
});

test('thân issue có đủ metadata không bù được thanh bên còn thiếu', async () => {
  const { calls, apiRequest } = recorder();
  const result = await triageIssue(
    { number: 15, body: STALE_BODY, ...issue({ fields: { Effort: 'Medium' } }) },
    { ...TRIAGE_OPTIONS, apiRequest },
  );
  assert.deepEqual(result.errors, ['Priority is required']);
  assert.deepEqual(calls, [
    ['POST', 'repos/netverse3d/netverse3d/issues/15/labels', { labels: ['needs-triage'] }],
  ]);
});

test('thanh bên đủ metadata thì gỡ needs-triage, giữ nhãn khác', async () => {
  const { calls, apiRequest } = recorder();
  await triageIssue(
    { number: 15, ...issue({ labels: ['area:infra', 'needs-triage', 'blocked'] }) },
    { ...TRIAGE_OPTIONS, apiRequest },
  );
  assert.deepEqual(calls, [
    ['DELETE', 'repos/netverse3d/netverse3d/issues/15/labels/needs-triage'],
  ]);
});

test('issue đã có needs-triage và vẫn thiếu metadata thì không ghi lại', async () => {
  const { calls, apiRequest } = recorder();
  await triageIssue(
    { number: 15, ...issue({ labels: ['area:infra', 'needs-triage'], milestone: null }) },
    { ...TRIAGE_OPTIONS, apiRequest },
  );
  assert.deepEqual(calls, []);
});

test('lỗi API khi gắn needs-triage làm bước triage thất bại', async () => {
  await assert.rejects(
    triageIssue(
      { number: 15, ...issue({ fields: {} }) },
      {
        ...TRIAGE_OPTIONS,
        apiRequest: async () => {
          throw new Error('API failed');
        },
      },
    ),
    /API failed/,
  );
});

test('đọc tên lựa chọn Priority và chuỗi ngày từ REST Issue Fields', () => {
  assert.deepEqual(
    parseIssueFieldValues([
      {
        issue_field_name: 'Priority',
        data_type: 'single_select',
        single_select_option: { name: 'High' },
        value: 2,
      },
      { issue_field_name: 'Start date', data_type: 'date', value: '2026-11-15' },
    ]),
    { Priority: 'High', 'Start date': '2026-11-15' },
  );
});

test('audit báo issue lỗi và chỉ đề xuất thêm nhãn needs-triage', () => {
  const report = planIssueAudit(
    [
      {
        number: 41,
        title: 'Thiếu Priority',
        type: { name: 'Task' },
        labels: [{ name: 'area:identity' }],
        milestone: { title: 'M1 · Giao diện và Identity' },
        fields: { Effort: 'Medium' },
      },
    ],
    {
      areaLabels: ['area:identity'],
      milestones: ['M1 · Giao diện và Identity'],
    },
  );
  assert.ok(report.issues[0].errors.includes('Priority is required'));
  assert.deepEqual(report.changes, [{ number: 41, action: 'add' }]);
});

test('audit chỉ bỏ needs-triage khi metadata hợp lệ và không tự điền Priority/Effort', () => {
  const report = planIssueAudit(
    [
      {
        number: 42,
        title: 'Đã đủ metadata',
        type: { name: 'Task' },
        labels: [{ name: 'area:identity' }, { name: 'needs-triage' }],
        milestone: { title: 'M1 · Giao diện và Identity' },
        fields: { Priority: 'High', Effort: 'Medium' },
      },
    ],
    {
      areaLabels: ['area:identity'],
      milestones: ['M1 · Giao diện và Identity'],
    },
  );
  assert.deepEqual(report.changes, [{ number: 42, action: 'remove' }]);
});

test('audit mặc định không ghi GitHub và --apply chỉ chạy sau bước xem trước', async () => {
  const calls = [];
  const issue = {
    number: 41,
    type: { name: 'Task' },
    labels: [],
    milestone: null,
    fields: {},
  };
  const options = {
    areaLabels: ['area:identity'],
    milestones: ['M1 · Giao diện và Identity'],
    apiRequest: async (...args) => calls.push(['write', ...args]),
    onPreview: () => calls.push(['preview']),
  };
  await runIssueAudit([issue], options);
  assert.deepEqual(calls, [['preview']]);

  calls.length = 0;
  await runIssueAudit([issue], { ...options, apply: true });
  assert.deepEqual(calls, [
    ['preview'],
    ['write', 'POST', 'repos/netverse3d/netverse3d/issues/41/labels', { labels: ['needs-triage'] }],
  ]);
});

test('issue Task phải có Effort', () => {
  assert.deepEqual(validateIssueMetadata(issue({ fields: { Priority: 'High' } })), [
    'Effort is required',
  ]);
});

test('danh mục Issue Fields dùng ID và option ID chính thức, không cần đọc organization', () => {
  assert.deepEqual(ISSUE_FIELD_CATALOG, [
    {
      id: 'IFSS_kgDOAvSbTg',
      name: 'Priority',
      options: [
        { id: 'IFSSO_kgDOBSyqEA', name: 'Urgent' },
        { id: 'IFSSO_kgDOBSyqEg', name: 'High' },
        { id: 'IFSSO_kgDOBSyqEw', name: 'Medium' },
        { id: 'IFSSO_kgDOBSyqFA', name: 'Low' },
      ],
    },
    { id: 'IFD_kgDOAvSbUg', name: 'Start date' },
    { id: 'IFD_kgDOAvSbUw', name: 'Target date' },
    {
      id: 'IFSS_kgDOAvSbVA',
      name: 'Effort',
      options: [
        { id: 'IFSSO_kgDOBSyqGA', name: 'High' },
        { id: 'IFSSO_kgDOBSyqGg', name: 'Medium' },
        { id: 'IFSSO_kgDOBSyqHA', name: 'Low' },
      ],
    },
  ]);
  assert.deepEqual(issueFieldInputs(ISSUE_FIELD_CATALOG, { priority: 'High', effort: 'Medium' }), [
    { fieldId: 'IFSS_kgDOAvSbTg', singleSelectOptionId: 'IFSSO_kgDOBSyqEg' },
    { fieldId: 'IFSS_kgDOAvSbVA', singleSelectOptionId: 'IFSSO_kgDOBSyqGg' },
  ]);
  assert.match(ISSUE_FIELD_QUERY, /node\(id: \$issueId\)/);
  assert.doesNotMatch(ISSUE_FIELD_QUERY, /organization\s*\(/);
});

test('Ready cần assignee, Start date và Target date', () => {
  assert.deepEqual(validateIssueMetadata(issue(), { ready: true }), [
    'Assignees are required before Ready',
    'Start date is required before Ready',
    'Target date is required before Ready',
  ]);
});

test('Ready hợp lệ khi người nhận và hai ngày đã có', () => {
  assert.deepEqual(
    validateIssueMetadata(
      issue({
        assignees: ['baodhg'],
        fields: {
          Priority: 'High',
          Effort: 'Medium',
          'Start date': '2026-11-15',
          'Target date': '2026-11-18',
        },
      }),
      { ready: true },
    ),
    [],
  );
});

test('workflow chạy kiểm hình thức đặc tả sau bước metadata, lỗi đặc tả không làm hỏng job', () => {
  const workflow = parse(readFileSync('.github/workflows/issue-quality.yml', 'utf8'));
  const steps = workflow.jobs.sync.steps;
  const metadata = steps.findIndex((step) => step.run?.includes('issue-quality.mjs --triage'));
  const spec = steps.findIndex((step) => step.run?.includes('issue-quality.mjs --spec'));
  assert.ok(metadata >= 0 && spec > metadata, 'thiếu bước --spec sau bước --triage');
  assert.equal(steps[spec].if, 'always()');
});

test('gắn hoặc gỡ needs-triage không ghi lại danh sách nhãn', async () => {
  const calls = [];
  const apiRequest = async (...args) => calls.push(args);
  await triageIssue(
    { number: 15, ...issue({ labels: ['area:infra', 'blocked'], fields: {} }) },
    { ...TRIAGE_OPTIONS, apiRequest },
  );
  await triageIssue(
    { number: 16, ...issue({ labels: ['area:infra', 'blocked', 'needs-triage'] }) },
    { ...TRIAGE_OPTIONS, apiRequest },
  );
  assert.deepEqual(
    calls.map(([method]) => method),
    ['POST', 'DELETE'],
  );
  assert.ok(
    calls.every(
      ([, , payload]) =>
        payload === undefined || !('labels' in payload) || payload.labels.length === 1,
    ),
  );
});
