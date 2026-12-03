import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import ts from 'typescript';

const SKIPPED = new Set(['node_modules', 'dist', 'generated', 'coverage', 'build']);

function filesUnder(directory, controllersOnly = true) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory())
      return SKIPPED.has(entry.name) ? [] : filesUnder(path, controllersOnly);
    return entry.isFile() &&
      /\.(?:[mc]?ts|tsx)$/.test(path) &&
      (!controllersOnly || isController(path))
      ? [path]
      : [];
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
  const typescriptPath = path
    .replace(/\.mjs$/, '.mts')
    .replace(/\.cjs$/, '.cts')
    .replace(/\.js$/, '.ts');
  for (const candidate of [
    path,
    typescriptPath,
    `${path}.ts`,
    `${path}.tsx`,
    `${path}.mts`,
    `${path}.cts`,
    join(path, 'index.ts'),
    join(path, 'index.tsx'),
    join(path, 'index.mts'),
    join(path, 'index.cts'),
  ]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function exportsRepository(file, names) {
  const targetSource = parse(file);
  const repositories = new Set(
    targetSource.statements
      .filter(
        (node) =>
          ts.isClassDeclaration(node) && node.name && /(?:Repository|Repo)$/.test(node.name.text),
      )
      .map((node) => node.name.text),
  );
  return targetSource.statements.some((node) => {
    if (ts.isClassDeclaration(node) && node.name && repositories.has(node.name.text)) {
      if (!node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword))
        return false;
      const isDefault = node.modifiers?.some(
        (modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword,
      );
      return names === null || names.has(isDefault ? 'default' : node.name.text);
    }
    return (
      ts.isExportDeclaration(node) &&
      !node.moduleSpecifier &&
      node.exportClause &&
      ts.isNamedExports(node.exportClause) &&
      node.exportClause.elements.some(
        (item) =>
          repositories.has((item.propertyName ?? item.name).text) &&
          (names === null || names.has(item.name.text)),
      )
    );
  });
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
      function inspect(file, exportsOnly, wanted = null) {
        const key = `${file}:${wanted ? [...wanted].sort().join(',') : '*'}`;
        if (visited.has(key)) return;
        visited.add(key);
        for (const { specifier, names } of moduleEdges(file, exportsOnly, wanted)) {
          const target = modulePath(file, specifier, serviceRoot);
          const normalized = target?.split(sep).join('/') ?? '';
          if (
            specifier === 'crypto' ||
            specifier === 'node:crypto' ||
            specifier === '@prisma/client' ||
            specifier.startsWith('@prisma/client/') ||
            /\.(?:repository|repo)(?:\.[cm]?[jt]s)?$/.test(normalized) ||
            /\/(?:repositories|infrastructure\/prisma|generated\/prisma)(?:\/|$)/.test(normalized)
          ) {
            violations.push(
              `${relative(root, controller)} imports '${specifier}' via ${relative(root, file)}`,
            );
            continue;
          }
          const next = target && sourceFile(target);
          if (next && exportsRepository(next, names)) {
            violations.push(
              `${relative(root, controller)} imports '${specifier}' via ${relative(root, file)}`,
            );
            continue;
          }
          if (next) inspect(next, true, names);
        }
      }
      inspect(controller, false);
    }
  }
  return violations;
}

function moduleEdges(file, exportsOnly, wanted) {
  const source = parse(file);
  const edges = [];
  const exportedLocals = new Set();
  const accepts = (name) => wanted === null || wanted.has(name);
  for (const node of source.statements) {
    if (
      ts.isFunctionDeclaration(node) &&
      node.name &&
      accepts(node.name.text) &&
      node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) &&
      node.body
    ) {
      const parameters = new Set(
        node.parameters
          .filter((parameter) => ts.isIdentifier(parameter.name))
          .map((parameter) => parameter.name.text),
      );
      function collectIdentifiers(child) {
        if (ts.isIdentifier(child) && !parameters.has(child.text)) exportedLocals.add(child.text);
        ts.forEachChild(child, collectIdentifiers);
      }
      collectIdentifiers(node.body);
    }
    if (
      ts.isVariableStatement(node) &&
      node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
    ) {
      for (const declaration of node.declarationList.declarations) {
        if (
          ts.isIdentifier(declaration.name) &&
          accepts(declaration.name.text) &&
          declaration.initializer &&
          ts.isNewExpression(declaration.initializer) &&
          ts.isIdentifier(declaration.initializer.expression)
        ) {
          exportedLocals.add(declaration.initializer.expression.text);
        }
      }
    }
    if (ts.isExportAssignment(node) && ts.isIdentifier(node.expression) && accepts('default')) {
      exportedLocals.add(node.expression.text);
    }
    if (!ts.isExportDeclaration(node)) continue;
    if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      if (!node.exportClause) edges.push({ specifier: node.moduleSpecifier.text, names: wanted });
      else if (ts.isNamedExports(node.exportClause)) {
        const names = node.exportClause.elements
          .filter((item) => accepts(item.name.text))
          .map((item) => (item.propertyName ?? item.name).text);
        if (names.length)
          edges.push({ specifier: node.moduleSpecifier.text, names: new Set(names) });
      } else if (accepts(node.exportClause.name.text)) {
        edges.push({ specifier: node.moduleSpecifier.text, names: null });
      }
    } else if (node.exportClause && ts.isNamedExports(node.exportClause)) {
      for (const item of node.exportClause.elements) {
        if (accepts(item.name.text)) exportedLocals.add((item.propertyName ?? item.name).text);
      }
    }
  }
  function visit(node) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = node.importClause;
      if (!clause) {
        if (!exportsOnly) edges.push({ specifier: node.moduleSpecifier.text, names: null });
      } else {
        const names = [];
        if (clause.name && (!exportsOnly || exportedLocals.has(clause.name.text)))
          names.push('default');
        const bindings = clause.namedBindings;
        if (
          bindings &&
          ts.isNamespaceImport(bindings) &&
          (!exportsOnly || exportedLocals.has(bindings.name.text))
        ) {
          edges.push({ specifier: node.moduleSpecifier.text, names: null });
        } else if (bindings && ts.isNamedImports(bindings)) {
          for (const item of bindings.elements) {
            if (!exportsOnly || exportedLocals.has(item.name.text))
              names.push((item.propertyName ?? item.name).text);
          }
        }
        if (names.length)
          edges.push({ specifier: node.moduleSpecifier.text, names: new Set(names) });
      }
    } else if (
      ts.isImportEqualsDeclaration(node) &&
      (!exportsOnly || exportedLocals.has(node.name.text)) &&
      ts.isExternalModuleReference(node.moduleReference) &&
      node.moduleReference.expression &&
      ts.isStringLiteral(node.moduleReference.expression)
    ) {
      edges.push({ specifier: node.moduleReference.expression.text, names: null });
    } else if (
      !exportsOnly &&
      ts.isCallExpression(node) &&
      node.arguments.length === 1 &&
      ts.isStringLiteral(node.arguments[0]) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    ) {
      edges.push({ specifier: node.arguments[0].text, names: null });
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return edges;
}

export function findCrossModuleRepositoryViolations(root) {
  const services = join(root, 'services');
  if (!existsSync(services)) return [];
  const violations = [];
  for (const entry of readdirSync(services, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const serviceRoot = join(services, entry.name);
    const moduleRoot = join(serviceRoot, 'src', 'modules');
    for (const file of filesUnder(moduleRoot, false)) {
      const owner = relative(moduleRoot, file).split(sep)[0];
      const visited = new Set();
      function inspect(current, exportsOnly, wanted = null) {
        const key = `${current}:${wanted ? [...wanted].sort().join(',') : '*'}`;
        if (visited.has(key)) return;
        visited.add(key);
        for (const { specifier, names } of moduleEdges(current, exportsOnly, wanted)) {
          const target = modulePath(current, specifier, serviceRoot);
          if (!target) continue;
          const path = relative(moduleRoot, target).split(sep).join('/');
          const parts = path.split('/');
          const targetModule = parts[0];
          if (
            targetModule &&
            targetModule !== owner &&
            targetModule !== '..' &&
            (parts.includes('repositories') || /\.(?:repository|repo)(?:\.[cm]?[jt]s)?$/.test(path))
          ) {
            violations.push(
              `${relative(root, file)} imports '${specifier}' via ${relative(root, current)}`,
            );
            continue;
          }
          const next = sourceFile(target);
          if (next && targetModule && targetModule !== owner && targetModule !== '..') {
            if (exportsRepository(next, names)) {
              violations.push(
                `${relative(root, file)} imports '${specifier}' via ${relative(root, current)}`,
              );
              continue;
            }
          }
          if (next) inspect(next, true, names);
        }
      }
      inspect(file, false);
    }
  }
  return violations;
}

export function findServicePersistenceViolations(root) {
  const services = join(root, 'services');
  if (!existsSync(services)) return [];
  const violations = [];
  const operation = /^(?:find|create|update|delete|upsert|count|aggregate|groupBy)/;
  for (const entry of readdirSync(services, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const sourceRoot = join(services, entry.name, 'src');
    for (const file of filesUnder(sourceRoot, false)) {
      const source = parse(file);
      const parts = relative(sourceRoot, file).split(sep);
      if (
        parts.some((part) =>
          ['adapters', 'generated', 'infrastructure', 'repositories'].includes(part),
        ) ||
        (!/\.service\.(?:[mc]?ts|tsx)$/.test(file) &&
          !parts.some((part) =>
            ['application', 'services', 'use-cases', 'usecases'].includes(part),
          ) &&
          !source.statements.some(
            (node) => ts.isClassDeclaration(node) && node.name && /Service$/.test(node.name.text),
          ))
      )
        continue;
      const prismaNamespaces = new Set();
      const transactionFields = new Set();
      let found = false;
      function collectFields(node) {
        if (
          ts.isParameter(node) &&
          ts.isConstructorDeclaration(node.parent) &&
          ts.isIdentifier(node.name) &&
          node.modifiers?.some((modifier) =>
            [
              ts.SyntaxKind.PrivateKeyword,
              ts.SyntaxKind.PublicKeyword,
              ts.SyntaxKind.ProtectedKeyword,
              ts.SyntaxKind.ReadonlyKeyword,
            ].includes(modifier.kind),
          ) &&
          node.type &&
          /^(?:PrismaDb|DbTransaction|(?:Prisma\.)?TransactionClient)$/.test(
            node.type.getText(source),
          )
        )
          transactionFields.add(node.name.text);
        ts.forEachChild(node, collectFields);
      }
      collectFields(source);
      for (const node of source.statements) {
        if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier)) continue;
        if (!/(?:@prisma\/client|prisma\/client|prisma\.service)/.test(node.moduleSpecifier.text))
          continue;
        const clause = node.importClause;
        const bindings = clause?.namedBindings;
        if (
          clause &&
          !clause.isTypeOnly &&
          bindings &&
          ts.isNamedImports(bindings) &&
          bindings.elements.some(
            (item) =>
              !item.isTypeOnly &&
              ['PrismaClient', 'PrismaService'].includes((item.propertyName ?? item.name).text),
          )
        )
          found = true;
        if (clause && !clause.isTypeOnly && bindings && ts.isNamespaceImport(bindings))
          prismaNamespaces.add(bindings.name.text);
      }
      function analyze(scope, inheritedTransactions = new Set(), inheritedModels = new Set()) {
        const transactions = new Set(inheritedTransactions);
        const models = new Set(inheritedModels);
        if (ts.isFunctionLike(scope)) {
          const inferred =
            ts.isCallExpression(scope.parent) &&
            ((ts.isIdentifier(scope.parent.expression) &&
              /transaction/i.test(scope.parent.expression.text)) ||
              (ts.isPropertyAccessExpression(scope.parent.expression) &&
                (scope.parent.expression.name.text === 'transaction' ||
                  (scope.parent.expression.name.text === 'run' &&
                    /transaction/i.test(scope.parent.expression.expression.getText(source))))));
          for (const parameter of scope.parameters) {
            if (!ts.isIdentifier(parameter.name)) continue;
            const name = parameter.name.text;
            transactions.delete(name);
            models.delete(name);
            if (
              inferred ||
              (parameter.type &&
                /^(?:PrismaDb|DbTransaction|(?:Prisma\.)?TransactionClient)$/.test(
                  parameter.type.getText(source),
                ))
            )
              transactions.add(name);
          }
        }
        const inScope = (node, fn) => {
          if (node !== scope && ts.isFunctionLike(node)) return;
          fn(node);
          ts.forEachChild(node, (child) => inScope(child, fn));
        };
        let changed = true;
        while (changed) {
          changed = false;
          inScope(scope, (node) => {
            if (
              ts.isBinaryExpression(node) &&
              node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
              ts.isIdentifier(node.left) &&
              ts.isIdentifier(node.right) &&
              transactions.has(node.right.text) &&
              !transactions.has(node.left.text)
            ) {
              transactions.add(node.left.text);
              changed = true;
            }
            if (!ts.isVariableDeclaration(node) || !node.initializer) return;
            if (ts.isIdentifier(node.initializer) && transactions.has(node.initializer.text)) {
              if (ts.isIdentifier(node.name) && !transactions.has(node.name.text)) {
                transactions.add(node.name.text);
                changed = true;
              } else if (ts.isObjectBindingPattern(node.name))
                for (const part of node.name.elements)
                  if (ts.isIdentifier(part.name)) models.add(part.name.text);
            }
            if (
              ts.isIdentifier(node.name) &&
              (ts.isPropertyAccessExpression(node.initializer) ||
                ts.isElementAccessExpression(node.initializer)) &&
              ((ts.isIdentifier(node.initializer.expression) &&
                transactions.has(node.initializer.expression.text)) ||
                (ts.isPropertyAccessExpression(node.initializer.expression) &&
                  node.initializer.expression.expression.kind === ts.SyntaxKind.ThisKeyword &&
                  transactionFields.has(node.initializer.expression.name.text)))
            )
              models.add(node.name.text);
          });
        }
        function isShadowed(name, node) {
          for (let parent = node.parent; parent && parent !== scope; parent = parent.parent) {
            if (!ts.isBlock(parent) || (ts.isFunctionLike(scope) && parent === scope.body))
              continue;
            for (const statement of parent.statements) {
              if (!ts.isVariableStatement(statement)) continue;
              if (
                statement.declarationList.declarations.some(
                  (declaration) =>
                    ts.isIdentifier(declaration.name) &&
                    declaration.name.text === name &&
                    !(
                      declaration.initializer &&
                      ts.isIdentifier(declaration.initializer) &&
                      transactions.has(declaration.initializer.text)
                    ),
                )
              )
                return true;
            }
          }
          return false;
        }
        function inspect(node) {
          if (node !== scope && ts.isFunctionLike(node)) {
            analyze(node, transactions, models);
            return;
          }
          if (
            ts.isNewExpression(node) &&
            ts.isPropertyAccessExpression(node.expression) &&
            ts.isIdentifier(node.expression.expression) &&
            prismaNamespaces.has(node.expression.expression.text) &&
            ['PrismaClient', 'PrismaService'].includes(node.expression.name.text)
          )
            found = true;
          if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
            const name = ts.isPropertyAccessExpression(node)
              ? node.name.text
              : node.argumentExpression && ts.isStringLiteral(node.argumentExpression)
                ? node.argumentExpression.text
                : '';
            const model = node.expression;
            const rawTransaction =
              (ts.isIdentifier(model) &&
                transactions.has(model.text) &&
                !isShadowed(model.text, node)) ||
              (ts.isPropertyAccessExpression(model) &&
                model.expression.kind === ts.SyntaxKind.ThisKeyword &&
                transactionFields.has(model.name.text));
            if (rawTransaction && /^\$(?:queryRaw|executeRaw)(?:Unsafe)?$/.test(name)) found = true;
            const transactionModel =
              (ts.isPropertyAccessExpression(model) || ts.isElementAccessExpression(model)) &&
              ((ts.isIdentifier(model.expression) &&
                transactions.has(model.expression.text) &&
                !isShadowed(model.expression.text, node)) ||
                (ts.isPropertyAccessExpression(model.expression) &&
                  model.expression.expression.kind === ts.SyntaxKind.ThisKeyword &&
                  transactionFields.has(model.expression.name.text)));
            if (
              (transactionModel || (ts.isIdentifier(model) && models.has(model.text))) &&
              operation.test(name)
            )
              found = true;
          }
          ts.forEachChild(node, inspect);
        }
        inspect(scope);
      }
      analyze(source);
      if (found) violations.push(`${relative(root, file)} accesses Prisma or SQL directly`);
    }
  }
  return violations;
}

export function serviceBoundaryInventory(root) {
  const directory = join(root, 'services');
  if (!existsSync(directory)) return { services: 0, controllers: 0, moduleFiles: 0, details: [] };
  let services = 0;
  let controllers = 0;
  let moduleFiles = 0;
  const details = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const source = join(directory, entry.name, 'src');
    if (!existsSync(source) || !statSync(source).isDirectory()) continue;
    services++;
    const controllerCount = filesUnder(source).length;
    const moduleFileCount = filesUnder(join(source, 'modules'), false).length;
    controllers += controllerCount;
    moduleFiles += moduleFileCount;
    details.push({ name: entry.name, controllers: controllerCount, moduleFiles: moduleFileCount });
  }
  details.sort((left, right) => left.name.localeCompare(right.name));
  return { services, controllers, moduleFiles, details };
}

function resolvesRepository(file, specifier, names, serviceRoot, visited = new Set()) {
  const target = modulePath(file, specifier, serviceRoot);
  if (!target) return false;
  const normalized = target.split(sep).join('/');
  if (/\/repositories(?:\/|$)|\.(?:repository|repo)(?:\.[cm]?[jt]s)?$/.test(normalized))
    return true;
  const next = sourceFile(target);
  if (!next) return false;
  const key = `${next}:${names ? [...names].sort().join(',') : '*'}`;
  if (visited.has(key)) return false;
  visited.add(key);
  if (exportsRepository(next, names)) return true;
  return moduleEdges(next, true, names).some((edge) =>
    resolvesRepository(next, edge.specifier, edge.names, serviceRoot, visited),
  );
}

export function findNestRepositoryExports(root) {
  const directory = join(root, 'services');
  if (!existsSync(directory)) return [];
  const violations = [];
  for (const service of readdirSync(directory, { withFileTypes: true })) {
    if (!service.isDirectory()) continue;
    const serviceRoot = join(directory, service.name);
    for (const file of filesUnder(join(serviceRoot, 'src', 'modules'), false)) {
      const source = parse(file);
      const repositories = new Set();
      const namespaces = new Map();
      const moduleNames = new Set(['Module']);
      const nestNamespaces = new Set();
      const arrays = new Map();
      for (const node of source.statements) {
        if (ts.isVariableStatement(node))
          for (const declaration of node.declarationList.declarations) {
            if (
              ts.isIdentifier(declaration.name) &&
              declaration.initializer &&
              ts.isArrayLiteralExpression(declaration.initializer)
            )
              arrays.set(declaration.name.text, declaration.initializer);
          }
        if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier)) continue;
        const bindings = node.importClause?.namedBindings;
        if (
          node.moduleSpecifier.text === '@nestjs/common' &&
          bindings &&
          ts.isNamespaceImport(bindings)
        )
          nestNamespaces.add(bindings.name.text);
        if (
          node.moduleSpecifier.text === '@nestjs/common' &&
          bindings &&
          ts.isNamedImports(bindings)
        ) {
          for (const item of bindings.elements)
            if ((item.propertyName ?? item.name).text === 'Module') moduleNames.add(item.name.text);
        }
        if (!bindings) continue;
        if (ts.isNamespaceImport(bindings))
          namespaces.set(bindings.name.text, node.moduleSpecifier.text);
        if (ts.isNamedImports(bindings))
          for (const item of bindings.elements) {
            const original = (item.propertyName ?? item.name).text;
            if (
              resolvesRepository(file, node.moduleSpecifier.text, new Set([original]), serviceRoot)
            )
              repositories.add(item.name.text);
          }
      }
      function containsRepository(value, seen = new Set(), tokens = new Set()) {
        if (tokens.has(value.getText(source))) return true;
        if (ts.isIdentifier(value)) return repositories.has(value.text);
        if (ts.isPropertyAccessExpression(value) && ts.isIdentifier(value.expression)) {
          const specifier = namespaces.get(value.expression.text);
          return specifier
            ? resolvesRepository(file, specifier, new Set([value.name.text]), serviceRoot)
            : false;
        }
        if (ts.isSpreadElement(value) && ts.isIdentifier(value.expression)) {
          const name = value.expression.text;
          if (seen.has(name) || !arrays.has(name)) return false;
          seen.add(name);
          return arrays
            .get(name)
            .elements.some((element) => containsRepository(element, seen, tokens));
        }
        return false;
      }
      function inspect(node) {
        const decorator =
          ts.isDecorator(node) && ts.isCallExpression(node.expression) ? node.expression : null;
        const callee = decorator?.expression;
        if (
          decorator &&
          callee &&
          ((ts.isIdentifier(callee) && moduleNames.has(callee.text)) ||
            (ts.isPropertyAccessExpression(callee) &&
              ts.isIdentifier(callee.expression) &&
              nestNamespaces.has(callee.expression.text) &&
              callee.name.text === 'Module'))
        ) {
          const metadata = decorator.arguments[0];
          if (metadata && ts.isObjectLiteralExpression(metadata)) {
            const repositoryTokens = new Set();
            function collectProviders(value, seen = new Set()) {
              if (ts.isSpreadElement(value)) return collectProviders(value.expression, seen);
              if (ts.isIdentifier(value) && arrays.has(value.text) && !seen.has(value.text)) {
                seen.add(value.text);
                return collectProviders(arrays.get(value.text), seen);
              }
              if (ts.isArrayLiteralExpression(value)) {
                for (const element of value.elements) collectProviders(element, seen);
              } else if (ts.isObjectLiteralExpression(value)) {
                const properties = value.properties.filter(ts.isPropertyAssignment);
                const token = properties.find((item) => item.name.getText(source) === 'provide');
                const implementation = properties.find((item) =>
                  ['useClass', 'useExisting'].includes(item.name.getText(source)),
                );
                if (token && implementation && containsRepository(implementation.initializer))
                  repositoryTokens.add(token.initializer.getText(source));
              }
            }
            for (const item of metadata.properties) {
              if (
                ts.isPropertyAssignment(item) &&
                ts.isIdentifier(item.name) &&
                item.name.text === 'providers'
              )
                collectProviders(item.initializer);
            }
            for (const item of metadata.properties) {
              if (
                !ts.isPropertyAssignment(item) ||
                !ts.isIdentifier(item.name) ||
                item.name.text !== 'exports'
              )
                continue;
              const values = ts.isArrayLiteralExpression(item.initializer)
                ? item.initializer
                : ts.isIdentifier(item.initializer)
                  ? arrays.get(item.initializer.text)
                  : undefined;
              if (!values) continue;
              for (const value of values.elements)
                if (containsRepository(value, new Set(), repositoryTokens))
                  violations.push(
                    `${relative(root, file)} exports repository '${value.getText(source)}'`,
                  );
            }
          }
        }
        ts.forEachChild(node, inspect);
      }
      inspect(source);
    }
  }
  return violations;
}

export function findGuardRepositoryViolations(root) {
  const services = join(root, 'services');
  if (!existsSync(services)) return [];
  const violations = [];
  for (const entry of readdirSync(services, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const serviceRoot = join(services, entry.name);
    for (const guard of filesUnder(join(serviceRoot, 'src', 'modules'), false)) {
      const source = parse(guard);
      const guardTypes = new Set(['CanActivate']);
      for (const statement of source.statements) {
        if (
          !ts.isImportDeclaration(statement) ||
          !ts.isStringLiteral(statement.moduleSpecifier) ||
          statement.moduleSpecifier.text !== '@nestjs/common'
        )
          continue;
        const bindings = statement.importClause?.namedBindings;
        if (bindings && ts.isNamedImports(bindings))
          for (const item of bindings.elements) {
            if ((item.propertyName ?? item.name).text === 'CanActivate')
              guardTypes.add(item.name.text);
          }
      }
      if (
        !/\.guard\.(?:[mc]?ts|tsx)$/.test(guard) &&
        !source.statements.some(
          (node) =>
            ts.isClassDeclaration(node) &&
            ((node.name && /Guard$/.test(node.name.text)) ||
              node.heritageClauses?.some((clause) =>
                clause.types.some(
                  (type) =>
                    guardTypes.has(type.expression.getText()) ||
                    type.expression.getText().endsWith('.CanActivate'),
                ),
              )),
        )
      )
        continue;
      const visited = new Set();
      function inspect(file, exportsOnly, wanted = null) {
        const key = `${file}:${wanted ? [...wanted].sort().join(',') : '*'}`;
        if (visited.has(key)) return;
        visited.add(key);
        for (const { specifier, names } of moduleEdges(file, exportsOnly, wanted)) {
          const target = modulePath(file, specifier, serviceRoot);
          if (specifier === '@prisma/client' || specifier.startsWith('@prisma/client/')) {
            violations.push(
              `${relative(root, guard)} imports '${specifier}' via ${relative(root, file)}`,
            );
            continue;
          }
          if (!target) continue;
          const normalized = target.split(sep).join('/');
          const next = sourceFile(target);
          if (
            /\/(?:repositories|infrastructure\/prisma|generated\/prisma)(?:\/|$)|\.(?:repository|repo)(?:\.[cm]?[jt]s)?$/.test(
              normalized,
            ) ||
            (next && exportsRepository(next, names))
          ) {
            violations.push(
              `${relative(root, guard)} imports '${specifier}' via ${relative(root, file)}`,
            );
            continue;
          }
          if (next) inspect(next, true, names);
        }
      }
      inspect(guard, false);
    }
  }
  return violations;
}
