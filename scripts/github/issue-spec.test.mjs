import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';
import {
  detectProfile,
  lintIssueSpec,
  parseAcceptanceCriteria,
  renderSpecComment,
  SPEC_COMMENT_MARKER,
  syncSpecComment,
} from './issue-spec.mjs';

function body(sections) {
  return Object.entries(sections)
    .map(([heading, content]) => `### ${heading}\n\n${content}`)
    .join('\n\n');
}

const contractTask = body({
  'Mục tiêu': 'Workflow deploy theo tag đưa đúng image lên cụm.',
  'Bối cảnh': '`build-staging.yml` dừng ở registry.',
  'Chạm / Không chạm': 'Chạm: `.github/workflows/deploy.yml`\nKhông chạm: `infra/k8s/base`',
  'Việc cần làm': '- [ ] Thêm workflow deploy dùng chung',
  'Xong khi nào': [
    '- [ ] AC-1 Tạo tag stg → Deployment chạy đúng digest',
    '      Kiểm: `kubectl get deploy identity -o jsonpath={..image}` trả digest của tag',
    '- [ ] AC-2 (ca âm) Readiness hỏng → cụm quay về revision trước',
    '      Kiểm: `kubectl rollout history` cho thấy ReplicaSet cũ đang chạy',
  ].join('\n'),
  'Lệnh kiểm': '```shell\npnpm test:scripts\n```',
  'Không được làm': '- Không dùng tag `latest`.',
  'Câu hỏi mở': 'Không',
});

function rules(result) {
  return result.findings.map((finding) => finding.rule);
}

test('đọc mã AC, dòng Kiểm và ca âm trong mục Xong khi nào', () => {
  assert.deepEqual(parseAcceptanceCriteria(contractTask), [
    {
      id: 'AC-1',
      text: 'Tạo tag stg → Deployment chạy đúng digest',
      check: '`kubectl get deploy identity -o jsonpath={..image}` trả digest của tag',
      negative: false,
    },
    {
      id: 'AC-2',
      text: '(ca âm) Readiness hỏng → cụm quay về revision trước',
      check: '`kubectl rollout history` cho thấy ReplicaSet cũ đang chạy',
      negative: true,
    },
  ]);
});

test('đọc dòng Kiểm viết cùng dòng với AC và AC không có ô đánh dấu', () => {
  const criteria = parseAcceptanceCriteria(
    body({ 'Xong khi nào': '- AC-1 Lệnh chạy xong. Kiểm: `pnpm test:scripts` xanh' }),
  );
  assert.deepEqual(criteria, [
    { id: 'AC-1', text: 'Lệnh chạy xong.', check: '`pnpm test:scripts` xanh', negative: false },
  ]);
});

test('issue Công việc theo hợp đồng không có lỗi hình thức', () => {
  const result = lintIssueSpec({ type: 'Task', body: contractTask });
  assert.equal(result.profile, 'task');
  assert.deepEqual(result.findings, []);
});

test('nhận profile theo Type và heading đặc trưng', () => {
  assert.equal(detectProfile({ type: 'Bug', body: '### Câu hỏi mở\n\nKhông' }), 'bug');
  assert.equal(detectProfile({ type: 'Feature', body: '### Câu hỏi mở\n\nKhông' }), 'feature');
  assert.equal(
    detectProfile({
      type: 'Task',
      body: '### Câu hỏi nghiên cứu\n\nA?\n\n### Câu hỏi mở\n\nKhông',
    }),
    'research',
  );
  assert.equal(
    detectProfile({
      type: 'Task',
      body: '### Các lựa chọn và hệ quả\n\n1. A\n\n### Xong khi nào\n\n- [ ] AC-1 x',
    }),
    'decision',
  );
  assert.equal(detectProfile({ type: 'Task', body: contractTask }), 'task');
});

test('issue viết trước quy ước chỉ nhận thông tin legacy, không bị liệt kê lỗi', () => {
  const legacy = body({
    'Yêu cầu hoặc quyết định': 'REQ-039',
    'Bối cảnh': 'Bot cùng bộ xương với nhân vật.',
    'Việc cần làm': '- [ ] Bot đi giữa các điểm chờ',
    'Xong khi nào': 'Trong game, hẻm mẫu có bot qua lại tự nhiên; pnpm verify xanh.',
    'Ngoài phạm vi': 'Hội thoại với bot.',
  });
  const result = lintIssueSpec({ type: 'Task', body: legacy });
  assert.equal(result.profile, 'legacy');
  assert.deepEqual(
    result.findings.map((finding) => finding.level),
    ['info'],
  );
  assert.equal(renderSpecComment(result), null);
});

test('issue có mã AC nhưng viết trước quy ước, như #383, là legacy', () => {
  const beforeContract = body({
    'Yêu cầu hoặc quyết định': 'REQ-027',
    'Bối cảnh': 'Thuộc lộ trình vận hành #376.',
    'Việc cần làm': '- [ ] `.github/workflows/deploy.yml`',
    'Xong khi nào': '- [ ] AC-1 Deployment chạy đúng digest (`kubectl get deploy`).',
    'Không được làm': '- Không dùng tag trôi.',
  });
  const result = lintIssueSpec({ type: 'Task', body: beforeContract });
  assert.equal(result.profile, 'legacy');
  assert.equal(renderSpecComment(result), null);
});

test('issue câu hỏi cần chốt có AC được kiểm dù mẫu không có mục Câu hỏi mở', () => {
  const decision = body({
    'Tình huống': 'Hai REQ mâu thuẫn về giá giờ chơi.',
    'Các lựa chọn và hệ quả': '1. Giữ giá cũ\n2. Đổi giá',
    'Xong khi nào': '- [ ] AC-1 Quyết định được ghi lại',
  });
  const result = lintIssueSpec({ type: 'Task', body: decision });
  assert.equal(result.profile, 'decision');
  assert.deepEqual(rules(result), ['SPEC-05']);
});

test('form Công việc chưa điền báo thiếu mục, placeholder và thiếu AC', () => {
  const form = parse(readFileSync('.github/ISSUE_TEMPLATE/task.yml', 'utf8'));
  const submitted = form.body
    .filter((field) => field.type !== 'markdown')
    .map((field) => `### ${field.attributes.label}\n\n_No response_`)
    .join('\n\n');
  const result = lintIssueSpec({ type: 'Task', body: submitted });
  assert.equal(result.profile, 'task');
  assert.ok(rules(result).includes('SPEC-02'));
  assert.ok(rules(result).includes('SPEC-03'));
  assert.ok(result.findings.every((finding) => finding.level !== 'info'));
});

test('thiếu mục bắt buộc của profile báo SPEC-01 theo từng mục', () => {
  const result = lintIssueSpec({
    type: 'Task',
    body: contractTask.replace(/### Lệnh kiểm[\s\S]*?(?=### Không được làm)/, ''),
  });
  assert.deepEqual(
    result.findings.filter((finding) => finding.rule === 'SPEC-01').map((f) => f.message),
    ['Missing section "Lệnh kiểm".'],
  );
});

test('dòng chờ bổ sung của bộ sinh là placeholder', () => {
  const result = lintIssueSpec({
    type: 'Task',
    body: contractTask.replace(
      '- [ ] Thêm workflow deploy dùng chung',
      'Người nhận bổ sung mục này trước khi chuyển issue sang Ready.',
    ),
  });
  assert.deepEqual(rules(result), ['SPEC-02']);
});

test('AC trùng mã báo SPEC-04', () => {
  const result = lintIssueSpec({
    type: 'Task',
    body: contractTask.replace('AC-2 (ca âm)', 'AC-1 (ca âm)'),
  });
  assert.deepEqual(rules(result), ['SPEC-04']);
});

test('AC thiếu dòng Kiểm báo SPEC-05 kèm mã AC', () => {
  const result = lintIssueSpec({
    type: 'Task',
    body: contractTask.replace(
      '      Kiểm: `kubectl rollout history` cho thấy ReplicaSet cũ đang chạy\n',
      '',
    ),
  });
  assert.deepEqual(
    result.findings.map((finding) => [finding.rule, finding.message]),
    [['SPEC-05', 'AC-2 has no "Kiểm:" line.']],
  );
});

test('Công việc không có ca âm chỉ bị cảnh báo SPEC-06', () => {
  const result = lintIssueSpec({ type: 'Task', body: contractTask.replace('(ca âm) ', '') });
  assert.deepEqual(
    result.findings.map((finding) => [finding.rule, finding.level]),
    [['SPEC-06', 'warning']],
  );
});

test('Câu hỏi mở còn câu chưa trả lời báo SPEC-07, ghi Không thì sạch', () => {
  const open = lintIssueSpec({
    type: 'Task',
    body: contractTask.replace('### Câu hỏi mở\n\nKhông', '### Câu hỏi mở\n\n1. Thiết bị đo nào?'),
  });
  assert.deepEqual(rules(open), ['SPEC-07']);
  const answered = lintIssueSpec({
    type: 'Task',
    body: contractTask.replace(
      '### Câu hỏi mở\n\nKhông',
      '### Câu hỏi mở\n\nKhông. Đã chốt ngày 03/12.',
    ),
  });
  assert.deepEqual(answered.findings, []);
});

test('bình luận lint nói rõ là kiểm hình thức và mang dấu nhận diện', () => {
  const comment = renderSpecComment(
    lintIssueSpec({ type: 'Task', body: contractTask.replace('(ca âm) ', '') }),
  );
  assert.ok(comment.startsWith(SPEC_COMMENT_MARKER));
  assert.match(comment, /SPEC-06/);
  assert.match(comment, /format check/);
  assert.match(comment, /not a business review/);
  assert.match(comment, /ADR-0046/);
});

function fakeComments(initial = []) {
  const comments = [...initial];
  const calls = [];
  let nextId = 100;
  const apiRequest = async (method, path, payload) => {
    calls.push([method, path, payload]);
    if (method === 'GET') return /[?&]page=([2-9]|\d{2,})\b/.test(path) ? [] : comments;
    if (method === 'POST') {
      const created = { id: nextId++, body: payload.body, user: { login: 'github-actions[bot]' } };
      comments.push(created);
      return created;
    }
    const id = Number(path.split('/').pop());
    const index = comments.findIndex((comment) => comment.id === id);
    if (method === 'PATCH') comments[index] = { ...comments[index], body: payload.body };
    if (method === 'DELETE') comments.splice(index, 1);
    return null;
  };
  return { comments, calls, apiRequest };
}

test('bình luận lint được đăng một lần, sửa tại chỗ và xoá khi hết lỗi', async () => {
  const api = fakeComments([{ id: 1, body: 'Ý kiến của người dùng', user: { login: 'baodhg' } }]);
  const noNegative = lintIssueSpec({ type: 'Task', body: contractTask.replace('(ca âm) ', '') });
  const openQuestion = lintIssueSpec({
    type: 'Task',
    body: contractTask.replace('### Câu hỏi mở\n\nKhông', '### Câu hỏi mở\n\n1. Ngưỡng nào?'),
  });

  await syncSpecComment(7, noNegative, { apiRequest: api.apiRequest });
  await syncSpecComment(7, openQuestion, { apiRequest: api.apiRequest });
  assert.equal(api.comments.filter((c) => c.body.startsWith(SPEC_COMMENT_MARKER)).length, 1);
  assert.match(api.comments.at(-1).body, /SPEC-07/);

  await syncSpecComment(7, lintIssueSpec({ type: 'Task', body: contractTask }), {
    apiRequest: api.apiRequest,
  });
  assert.deepEqual(api.comments, [
    { id: 1, body: 'Ý kiến của người dùng', user: { login: 'baodhg' } },
  ]);
});

test('đồng bộ bình luận lint chỉ gọi API bình luận, không sửa thân hay metadata issue', async () => {
  const api = fakeComments();
  await syncSpecComment(
    7,
    lintIssueSpec({ type: 'Task', body: contractTask.replace('(ca âm) ', '') }),
    { apiRequest: api.apiRequest },
  );
  await syncSpecComment(7, lintIssueSpec({ type: 'Task', body: contractTask }), {
    apiRequest: api.apiRequest,
  });
  for (const [, path] of api.calls) {
    assert.match(path, /^repos\/netverse3d\/netverse3d\/issues\/(7\/)?comments/);
  }
});

test('bình luận lint không đổi thì không ghi lại', async () => {
  const api = fakeComments();
  const result = lintIssueSpec({ type: 'Task', body: contractTask.replace('(ca âm) ', '') });
  await syncSpecComment(7, result, { apiRequest: api.apiRequest });
  await syncSpecComment(7, result, { apiRequest: api.apiRequest });
  assert.deepEqual(
    api.calls.map(([method]) => method),
    ['GET', 'POST', 'GET'],
  );
});

const AFTER_CONTRACT = '2026-12-04T00:00:00Z';
const BEFORE_CONTRACT = '2026-12-01T00:00:00Z';

test('issue tạo sau ADR-0046 thiếu mục Câu hỏi mở bị báo SPEC-01, issue cũ vẫn là legacy', () => {
  const withoutQuestions = contractTask.replace(/\n\n### Câu hỏi mở\n\nKhông$/, '');
  const fresh = lintIssueSpec({ type: 'Task', body: withoutQuestions, created_at: AFTER_CONTRACT });
  assert.equal(fresh.profile, 'task');
  assert.deepEqual(rules(fresh), ['SPEC-01']);
  const old = lintIssueSpec({ type: 'Task', body: withoutQuestions, created_at: BEFORE_CONTRACT });
  assert.deepEqual(rules(old), ['SPEC-00']);
});

test('Câu hỏi mở ghi Không nhưng còn câu hỏi hoặc gạch đầu dòng vẫn báo SPEC-07', () => {
  for (const content of [
    'Không.\n- Ngưỡng FPS là bao nhiêu?',
    'Không, trừ: ngưỡng nào?',
    'Không.\n1. Thiết bị đo',
  ]) {
    const result = lintIssueSpec({
      type: 'Task',
      body: contractTask.replace('### Câu hỏi mở\n\nKhông', `### Câu hỏi mở\n\n${content}`),
    });
    assert.deepEqual(rules(result), ['SPEC-07'], content);
  }
});

test('AC không có nội dung báo SPEC-08, dòng Kiểm chỉ có dấu ba chấm báo SPEC-05', () => {
  const criteria = (lines) =>
    lintIssueSpec({
      type: 'Task',
      body: contractTask.replace(
        /### Xong khi nào\n\n[\s\S]*?\n\n### Lệnh kiểm/,
        `### Xong khi nào\n\n${lines.join('\n')}\n\n### Lệnh kiểm`,
      ),
    });
  assert.deepEqual(
    rules(
      criteria([
        '- [ ] AC-1',
        '      Kiểm: ca test',
        '- [ ] AC-2 (ca âm) A → B',
        '      Kiểm: ca test',
      ]),
    ),
    ['SPEC-08'],
  );
  assert.deepEqual(rules(criteria(['- [ ] AC-1 (ca âm) …', '      Kiểm: ca test'])), ['SPEC-08']);
  assert.deepEqual(rules(criteria(['- [ ] AC-1 (ca âm) A → B', '      Kiểm: ...'])), ['SPEC-05']);
});

test('heading đặc tả lặp lại báo SPEC-09 nêu tên heading', () => {
  const duplicated = `${contractTask}\n\n### Xong khi nào\n\n- [ ] AC-1 (ca âm) điều ngược lại\n      Kiểm: khác`;
  const result = lintIssueSpec({ type: 'Task', body: duplicated });
  assert.deepEqual(rules(result), ['SPEC-09']);
  assert.match(result.findings[0].message, /Xong khi nào/);
});

test('Feature không có ca âm bị cảnh báo SPEC-06', () => {
  const feature = body({
    'Bối cảnh': 'Người chơi cần thuê máy.',
    'Kết quả người dùng nhận được': 'Thuê được máy trống.',
    'Xong khi nào': '- [ ] AC-1 Chọn máy trống → máy chuyển sang đang thuê\n      Kiểm: ca e2e',
    'Câu hỏi mở': 'Không',
  });
  const result = lintIssueSpec({ type: 'Feature', body: feature });
  assert.deepEqual(rules(result), ['SPEC-06']);
});

test('không sửa, không xoá bình luận mang dấu lint của người khác', async () => {
  const foreign = {
    id: 5,
    body: `${SPEC_COMMENT_MARKER}\nviết tay`,
    user: { login: 'teammate', type: 'User' },
  };
  const api = fakeComments([foreign]);
  await syncSpecComment(7, lintIssueSpec({ type: 'Task', body: contractTask }), {
    apiRequest: api.apiRequest,
  });
  const failing = lintIssueSpec({ type: 'Task', body: contractTask.replace('(ca âm) ', '') });
  await syncSpecComment(7, failing, { apiRequest: api.apiRequest });
  assert.deepEqual(api.comments[0], foreign);
  assert.deepEqual(
    api.calls.map(([method]) => method),
    ['GET', 'GET', 'POST'],
  );
});

test('bình luận lint của bot ở trang bình luận thứ hai được sửa tại chỗ', async () => {
  const firstPage = Array.from({ length: 100 }, (_, index) => ({
    id: index + 1,
    body: 'thảo luận',
    user: { login: 'teammate' },
  }));
  const own = {
    id: 500,
    body: `${SPEC_COMMENT_MARKER}\ncũ`,
    user: { login: 'github-actions[bot]' },
  };
  const calls = [];
  const apiRequest = async (method, path, payload) => {
    calls.push([method, path, payload]);
    if (method !== 'GET') return null;
    return /[?&]page=2\b/.test(path) ? [own] : /[?&]page=1\b/.test(path) ? firstPage : [];
  };
  const failing = lintIssueSpec({ type: 'Task', body: contractTask.replace('(ca âm) ', '') });
  await syncSpecComment(7, failing, { apiRequest });
  const writes = calls.filter(([method]) => method !== 'GET');
  assert.equal(writes.length, 1);
  assert.equal(writes[0][0], 'PATCH');
  assert.match(writes[0][1], /comments\/500$/);
});

const AFTER_NATIVE_METADATA = '2026-12-04T00:00:00Z';

test('issue mới chép khối metadata quản trị vào thân bị báo SPEC-10 nêu tên heading', () => {
  const withMetadata = `### Khu vực\n\narea:infra\n\n### Priority\n\nHigh\n\n${contractTask}`;
  const result = lintIssueSpec({
    type: 'Task',
    body: withMetadata,
    created_at: AFTER_NATIVE_METADATA,
  });
  assert.deepEqual(rules(result), ['SPEC-10', 'SPEC-10']);
  assert.match(result.findings[0].message, /Khu vực/);
  assert.match(result.findings[1].message, /Priority/);
  assert.match(result.findings[1].message, /sidebar/);
});

test('issue tạo trước khi metadata chuyển sang thanh bên không bị báo SPEC-10', () => {
  const withMetadata = `### Effort\n\nLow\n\n${contractTask}`;
  const result = lintIssueSpec({
    type: 'Task',
    body: withMetadata,
    created_at: '2026-12-03T10:00:00Z',
  });
  assert.deepEqual(rules(result), []);
});

test('chữ ### Priority nằm giữa dòng hoặc trong code của AC không bị coi là khối metadata', () => {
  const mentioned = contractTask.replace(
    '- [ ] AC-1 Tạo tag stg',
    '- [ ] AC-1 (ca âm) Body có `### Priority` là Medium, native là High → không ghi\n      Kiểm: ca test\n- [ ] AC-3 Tạo tag stg',
  );
  const inCode = mentioned.replace(
    '```shell\npnpm test:scripts\n```',
    '```markdown\n### Priority\n\nHigh\n```',
  );
  const result = lintIssueSpec({ type: 'Task', body: inCode, created_at: AFTER_NATIVE_METADATA });
  assert.deepEqual(rules(result), []);
});

test('heading nằm trong khối code không bị coi là mục, không bị đếm là trùng', () => {
  const quoted = contractTask.replace(
    '```shell\npnpm test:scripts\n```',
    '```markdown\n### Xong khi nào\n\n- [ ] AC-1 ví dụ\n```',
  );
  const result = lintIssueSpec({ type: 'Task', body: quoted, created_at: AFTER_NATIVE_METADATA });
  assert.deepEqual(rules(result), []);
});
