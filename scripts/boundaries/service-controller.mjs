import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import ts from 'typescript';

const SKIPPED = new Set(['node_modules', 'dist', 'generated', 'coverage', 'build']);

function filesUnder(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return SKIPPED.has(entry.name) ? [] : filesUnder(path);
    return entry.isFile() && path.endsWith('.ts') && isController(path) ? [path] : [];
  });
}

function parse(file) {
  return ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
}

function isController(file) {
  if (file.endsWith('.controller.ts')) return true;
  const source = parse(file);
  const names = new Set(['Controller']);
  const namespaces = new Set();
  for (const node of source.statements) {
    if (
      !ts.isImportDeclaration(node) ||
      !ts.isStringLiteral(node.moduleSpecifier) ||
      node.moduleSpecifier.text !== '@nestjs/common'
    )
      continue;
    const bindings = node.importClause?.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings)) namespaces.add(bindings.name.text);
    if (bindings && ts.isNamedImports(bindings)) {
      for (const item of bindings.elements) {
        if ((item.propertyName ?? item.name).text === 'Controller') names.add(item.name.text);
      }
    }
  }
  return source.statements.some(
    (node) =>
      ts.isClassDeclaration(node) &&
      ts.canHaveDecorators(node) &&
      ts.getDecorators(node)?.some((decorator) => {
        if (!ts.isCallExpression(decorator.expression)) return false;
        const callee = decorator.expression.expression;
        return (
          (ts.isIdentifier(callee) && names.has(callee.text)) ||
          (ts.isPropertyAccessExpression(callee) &&
            ts.isIdentifier(callee.expression) &&
            namespaces.has(callee.expression.text) &&
            callee.name.text === 'Controller')
        );
      }),
  );
}

function modulePath(file, specifier, serviceRoot) {
  if (specifier.startsWith('@app/')) return resolve(serviceRoot, 'src', specifier.slice(5));
  if (specifier.startsWith('.')) return resolve(dirname(file), specifier);
  return null;
}

function sourceFile(path) {
  const typescriptPath = path.replace(/\.(?:mjs|cjs|js)$/, '.ts');
  for (const candidate of [
    path,
    typescriptPath,
    `${path}.ts`,
    `${path}.tsx`,
    join(path, 'index.ts'),
  ]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function references(file, exportsOnly) {
  const source = parse(file);
  const found = [];
  if (exportsOnly) {
    const exported = new Set();
    for (const node of source.statements) {
      if (ts.isExportAssignment(node) && ts.isIdentifier(node.expression)) {
        exported.add(node.expression.text);
      }
      if (
        ts.isExportDeclaration(node) &&
        !node.moduleSpecifier &&
        node.exportClause &&
        ts.isNamedExports(node.exportClause)
      ) {
        for (const item of node.exportClause.elements)
          exported.add((item.propertyName ?? item.name).text);
      }
    }
    for (const node of source.statements) {
      if (
        !ts.isImportDeclaration(node) ||
        !ts.isStringLiteral(node.moduleSpecifier) ||
        !node.importClause
      )
        continue;
      const clause = node.importClause;
      const bindings = clause.namedBindings;
      if (
        (clause.name && exported.has(clause.name.text)) ||
        (bindings && ts.isNamespaceImport(bindings) && exported.has(bindings.name.text)) ||
        (bindings &&
          ts.isNamedImports(bindings) &&
          bindings.elements.some((item) => exported.has(item.name.text)))
      ) {
        found.push(node.moduleSpecifier.text);
      }
    }
  }
  function visit(node) {
    if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      found.push(node.moduleSpecifier.text);
    } else if (
      !exportsOnly &&
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      found.push(node.moduleSpecifier.text);
    } else if (
      !exportsOnly &&
      ts.isCallExpression(node) &&
      node.arguments.length === 1 &&
      ts.isStringLiteral(node.arguments[0]) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    ) {
      found.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return found;
}

export function findServiceControllerViolations(root) {
  const services = join(root, 'services');
  if (!existsSync(services)) return [];
  const violations = [];
  for (const entry of readdirSync(services, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const serviceRoot = join(services, entry.name);
    for (const controller of filesUnder(join(serviceRoot, 'src'))) {
      const visited = new Set();
      function inspect(file, exportsOnly) {
        if (visited.has(file)) return;
        visited.add(file);
        for (const specifier of references(file, exportsOnly)) {
          const target = modulePath(file, specifier, serviceRoot);
          const normalized = target?.split(sep).join('/') ?? '';
          if (
            specifier === 'crypto' ||
            specifier === 'node:crypto' ||
            specifier === '@prisma/client' ||
            specifier.startsWith('@prisma/client/') ||
            /\.repository(?:\.[cm]?[jt]s)?$/.test(normalized) ||
            /\/(?:repositories|infrastructure\/prisma|generated\/prisma)(?:\/|$)/.test(normalized)
          ) {
            violations.push(
              `${relative(root, controller)} imports '${specifier}' via ${relative(root, file)}`,
            );
            continue;
          }
          const next = target && sourceFile(target);
          if (next) inspect(next, true);
        }
      }
      inspect(controller, false);
    }
  }
  return violations;
}
