const ts = require("typescript");
function shape(node) {
  const result = [ts.SyntaxKind[node.kind]];
  if (
    ts.isIdentifier(node) ||
    ts.isStringLiteral(node) ||
    ts.isNumericLiteral(node) ||
    ts.isNoSubstitutionTemplateLiteral(node)
  )
    result.push(node.text);
  ts.forEachChild(node, (child) => {
    result.push(shape(child));
  });
  return result;
}
function handlers(source, file) {
  const tree = ts.createSourceFile(
      file,
      source,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    ),
    out = {};
  function walk(node) {
    if (
      ts.isFunctionDeclaration(node) &&
      node.name &&
      (node.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword) ||
        ["exportCsv", "csvCell"].includes(node.name.text))
    )
      out[node.name.text] = shape(node);
    ts.forEachChild(node, walk);
  }
  walk(tree);
  return out;
}
module.exports = { handlers };
