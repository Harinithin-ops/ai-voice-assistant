import ast
import operator
import re

WORDS = {"plus": "+", "minus": "-", "times": "*", "multiplied by": "*", "divided by": "/"}
OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}


def calculate(expression):
    if len(expression) > 160:
        raise ValueError
    for word, symbol in WORDS.items():
        expression = re.sub(r"\b" + word + r"\b", symbol, expression)
    if not re.fullmatch(r"[0-9.+*/() \-]+", expression):
        raise ValueError

    def visit(node):
        if isinstance(node, ast.Constant) and type(node.value) in (int, float):
            result = node.value
        elif isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.USub, ast.UAdd)):
            result = visit(node.operand) * (-1 if isinstance(node.op, ast.USub) else 1)
        elif isinstance(node, ast.BinOp) and type(node.op) in OPS:
            result = OPS[type(node.op)](visit(node.left), visit(node.right))
        else:
            raise ValueError
        if abs(result) > 10**15:
            raise ValueError
        return result

    return visit(ast.parse(expression.strip(), mode="eval").body)
