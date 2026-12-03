import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';

const REQUIRED_ISSUE_DETAILS = [
  'Assignees',
  'Labels',
  'Type',
  'Priority',
  'Effort',
  'Start date',
  'Target date',
];
const TEMPLATE_DIRECTORY = '.github/ISSUE_TEMPLATE';

function issueTemplates() {
  return readdirSync(TEMPLATE_DIRECTORY)
    .filter((name) => name.endsWith('.yml') && name !== 'config.yml')
    .map((name) => ({ name, ...parse(readFileSync(`${TEMPLATE_DIRECTORY}/${name}`, 'utf8')) }));
}

function requiredFieldIds(template) {
  return template.body
    .filter((field) => field.validations?.required === true)
    .map((field) => field.id);
}

function dropdownOptions(template, id) {
  const field = template.body.find((item) => item.id === id);
  assert.equal(field?.type, 'dropdown', `${template.name} phải dùng dropdown cho ${id}`);
  return field.attributes.options;
}

test('tài liệu đóng góp nêu đủ bảy thông tin bắt buộc của issue', () => {
  const guide = readFileSync('CONTRIBUTING.md', 'utf8');
  for (const detail of REQUIRED_ISSUE_DETAILS) {
    assert.ok(guide.includes(detail), `CONTRIBUTING.md thiếu ${detail}`);
  }
});

test('tài liệu đóng góp yêu cầu mỗi PR vào staging đóng một issue', () => {
  const guide = readFileSync('CONTRIBUTING.md', 'utf8');
  assert.match(guide, /Closes #/);
  assert.match(guide, /staging/);
});

test('mẫu issue nào cũng bắt buộc ô bối cảnh và ô xong khi nào', () => {
  const templates = issueTemplates();
  assert.ok(templates.length >= 4);
  for (const template of templates) {
    const required = requiredFieldIds(template);
    assert.ok(required.includes('context'), `${template.name} thiếu ô bối cảnh bắt buộc`);
    assert.ok(required.includes('done'), `${template.name} thiếu ô xong khi nào bắt buộc`);
  }
});

test('mẫu issue nào cũng nhắc điền thông tin ở thanh bên', () => {
  for (const template of issueTemplates()) {
    const reminder = template.body.find((field) => field.type === 'markdown');
    assert.ok(reminder, `${template.name} thiếu lời nhắc`);
    for (const detail of ['Assignees', 'Area', 'Milestone', 'Priority', 'đồng bộ']) {
      assert.ok(reminder.attributes.value.includes(detail), `${template.name} thiếu ${detail}`);
    }
    if (template.type === 'Feature') {
      assert.ok(reminder.attributes.value.includes('Effort không bắt buộc'));
    } else {
      assert.ok(reminder.attributes.value.includes('Effort'));
    }
  }
});

test('mẫu issue bắt buộc chọn area, milestone và Priority', () => {
  for (const template of issueTemplates()) {
    const required = requiredFieldIds(template);
    for (const field of ['area', 'milestone', 'priority']) {
      assert.ok(required.includes(field), `${template.name} thiếu dropdown ${field} bắt buộc`);
    }
  }
});

test('Effort bắt buộc ở Task và Bug, còn Feature không yêu cầu Effort', () => {
  for (const template of issueTemplates()) {
    const required = requiredFieldIds(template);
    if (template.type === 'Feature') {
      assert.ok(!required.includes('effort'), `${template.name} không được bắt Effort`);
    } else {
      assert.ok(required.includes('effort'), `${template.name} thiếu Effort bắt buộc`);
    }
  }
});

test('lựa chọn metadata trong form khớp danh mục và field của repo', () => {
  const catalog = parse(readFileSync('docs/catalog.yaml', 'utf8'));
  const milestones = parse(readFileSync('docs/requirements/milestones.yaml', 'utf8'))
    .milestones.map((milestone) => milestone.title)
    .sort();
  const expectedAreas = [
    ...catalog.components.map((component) => `area:${component.id}`),
    'area:docs',
    'area:infra',
  ].sort();
  const expectedPriority = ['Urgent', 'High', 'Medium', 'Low'];
  const expectedEffort = ['High', 'Medium', 'Low'];

  for (const template of issueTemplates()) {
    assert.deepEqual(
      [...dropdownOptions(template, 'area')].sort(),
      expectedAreas,
      `${template.name} lệch danh sách area`,
    );
    assert.deepEqual(
      [...dropdownOptions(template, 'milestone')].sort(),
      milestones,
      `${template.name} lệch milestone`,
    );
    assert.deepEqual(
      dropdownOptions(template, 'priority'),
      expectedPriority,
      `${template.name} lệch Priority`,
    );
    if (template.type !== 'Feature') {
      assert.deepEqual(
        dropdownOptions(template, 'effort'),
        expectedEffort,
        `${template.name} lệch Effort`,
      );
    }
  }
});

test('tài liệu hướng dẫn đồng bộ metadata từ form và xử lý needs-triage', () => {
  const guide = readFileSync('CONTRIBUTING.md', 'utf8');
  const workflow = readFileSync('docs/wiki/team/workflow.md', 'utf8');
  const runbook = readFileSync('docs/runbooks/issue-quality.md', 'utf8');

  for (const document of [guide, workflow, runbook]) {
    assert.match(document, /needs-triage/);
    assert.match(document, /Priority/);
    assert.match(document, /Effort/);
  }

  assert.match(guide, /dropdown bắt buộc trong form/i);
  assert.match(guide, /đồng bộ/);
  assert.match(workflow, /pnpm issues:audit/);
  assert.match(runbook, /pnpm issues:audit --apply/);
  assert.match(runbook, /đọc.*trước.*ghi|preview/i);
  assert.match(runbook, /GITHUB_TOKEN/);
  assert.match(runbook, /scripts\/github\/backlog\.mjs/);
  assert.match(runbook, /Closes #/);
});

test('mẫu PR có bảng đối chiếu từng tiêu chí Xong khi nào', () => {
  const template = readFileSync('.github/pull_request_template.md', 'utf8');
  assert.match(template, /^## Đối chiếu Xong khi nào$/m);
  assert.match(template, /^\|\s*AC\s*\|\s*Kết quả\s*\|\s*Bằng chứng\s*\|$/m);
  assert.doesNotMatch(template, /Đã đáp ứng các mục "Xong khi nào"/);
});

test('tài liệu đóng góp nêu ngữ pháp AC, dòng Kiểm, ca âm và câu hỏi mở', () => {
  const guide = readFileSync('CONTRIBUTING.md', 'utf8');
  assert.match(guide, /AC-1/);
  assert.match(guide, /Kiểm:/);
  assert.match(guide, /ca âm/);
  assert.match(guide, /Câu hỏi mở/);
  assert.match(guide, /ADR-0046/);
  assert.match(guide, /#383/);
});

test('tài liệu đóng góp hướng dẫn tiêu chí cho việc mỹ thuật bằng mã tiêu chí', () => {
  const guide = readFileSync('CONTRIBUTING.md', 'utf8');
  assert.match(guide, /art-criteria\.md/);
  assert.match(guide, /ADR-0044/);
  assert.match(guide, /không sửa tay `\.glb`/i);
});

test('quy tắc làm việc có giao thức thi hành issue', () => {
  const rules = readFileSync('AGENTS.md', 'utf8');
  const section = rules.split(/^## /m).find((part) => part.startsWith('Thi hành một issue'));
  assert.ok(section, 'thiếu mục Thi hành một issue');
  assert.match(section, /Câu hỏi mở/);
  assert.match(section, /không sửa thân issue/i);
  assert.match(section, /Đối chiếu Xong khi nào/);
  assert.match(section, /ADR-0046/);
});

test('luồng làm việc trỏ người merge về bảng đối chiếu AC', () => {
  const workflow = readFileSync('docs/wiki/team/workflow.md', 'utf8');
  assert.match(workflow, /Đối chiếu Xong khi nào/);
  assert.match(workflow, /ADR-0046/);
});

const CONTRACT_TEMPLATES = ['task.yml', 'bug.yml', 'feature.yml', 'research.yml', 'drift.yml'];

function contractTemplate(file) {
  const template = parse(readFileSync(`${TEMPLATE_DIRECTORY}/${file}`, 'utf8'));
  return { ...template, name: file };
}

function fieldText(template, id) {
  const field = template.body.find((item) => item.id === id);
  assert.ok(field, `${template.name} thiếu ô ${id}`);
  return `${field.attributes.description ?? ''}\n${field.attributes.placeholder ?? ''}`;
}

test('mẫu cần đặc tả bắt buộc ô câu hỏi mở', () => {
  for (const name of ['task.yml', 'bug.yml', 'feature.yml', 'research.yml']) {
    const template = contractTemplate(name);
    assert.ok(requiredFieldIds(template).includes('open-questions'), `${name} thiếu ô câu hỏi mở`);
  }
});

test('mẫu Công việc và Nghiên cứu bắt buộc ô không được làm', () => {
  for (const name of ['task.yml', 'research.yml']) {
    const template = contractTemplate(name);
    assert.ok(requiredFieldIds(template).includes('forbidden'), `${name} thiếu ô không được làm`);
  }
});

test('mẫu Công việc bắt buộc mục tiêu, vùng chạm và lệnh kiểm', () => {
  const required = requiredFieldIds(contractTemplate('task.yml'));
  for (const id of ['goal', 'touch', 'commands']) {
    assert.ok(required.includes(id), `task.yml thiếu ô ${id}`);
  }
});

test('ô Xong khi nào gợi ý AC-1 và dòng Kiểm', () => {
  for (const name of CONTRACT_TEMPLATES) {
    const text = fieldText(contractTemplate(name), 'done');
    assert.match(text, /AC-1/, `${name} không gợi ý AC-1`);
    assert.match(text, /Kiểm:/, `${name} không gợi ý dòng Kiểm`);
    assert.match(text, /ADR-0046/, `${name} không dẫn ADR-0046`);
  }
});

test('mẫu Công việc gợi ý tiêu chí mỹ thuật có mã và bằng chứng ảnh', () => {
  const template = contractTemplate('task.yml');
  assert.match(fieldText(template, 'done'), /art-criteria\.md/);
  assert.match(fieldText(template, 'evidence'), /ảnh lab ba góc/);
  assert.match(fieldText(template, 'forbidden'), /`\.glb`/);
});

test('mẫu Nghiên cứu kết thúc bằng báo cáo, không đưa vào production', () => {
  const template = contractTemplate('research.yml');
  assert.equal(template.type, 'Task');
  assert.ok(requiredFieldIds(template).includes('question'));
  assert.match(fieldText(template, 'forbidden'), /production/);
});

test('mẫu Tính năng không nhận "mọi issue con đóng" làm tiêu chí', () => {
  assert.match(
    fieldText(contractTemplate('feature.yml'), 'done'),
    /không phải "mọi issue con đóng"/,
  );
});

test('bình luận không thay được thân issue làm hợp đồng hiện hành', () => {
  const rules = readFileSync('AGENTS.md', 'utf8');
  const decision = readFileSync('docs/decisions/ADR-0046-issue-execution-contract.md', 'utf8');
  const guide = readFileSync('CONTRIBUTING.md', 'utf8');
  assert.doesNotMatch(rules, /mới hơn thân issue thì theo bình luận/);
  for (const document of [rules, decision, guide]) {
    assert.match(
      document,
      /đổi phạm vi hoặc AC chỉ có hiệu lực khi người sở hữu đưa vào thân issue/i,
    );
  }
  assert.match(rules, /mâu thuẫn với thân issue thì dừng và hỏi người sở hữu/);
});
