const noCommentsPlugin = {
  rules: {
    "no-comments": {
      meta: {
        type: "problem",
        docs: { description: "Forbid all code comments so agents cannot clutter files" },
        schema: []
      },
      create(context) {
        return {
          Program() {
            const sourceCode = context.sourceCode;
            for (const comment of sourceCode.getAllComments()) {
              context.report({
                loc: comment.loc,
                message: "Comments are forbidden in src/ by autonomous agent guardrail."
              });
            }
          }
        };
      }
    }
  }
};

export default [
  {
    files: ["src/**/*.ts"],
    plugins: {
      "byox-guardrail": noCommentsPlugin
    },
    rules: {
      "byox-guardrail/no-comments": "error",
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector: "Identifier[name='useEffect']",
          message: "useEffect is banned by agent guardrail."
        },
        {
          selector: "TSAnyKeyword",
          message: "Explicit any is forbidden."
        }
      ]
    }
  },
  {
    files: ["src/core/**/*.ts"],
    rules: {
      "no-console": "error",
      "no-restricted-imports": [
        "error",
        {
          patterns: ["**/adapters/*", "**/cli/*", "**/ui/*"],
          paths: ["node:fs", "node:fs/promises", "node:http", "node:net", "node:child_process"]
        }
      ]
    }
  },
  {
    files: ["src/adapters/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: ["**/cli/*", "**/ui/*"]
        }
      ]
    }
  },
  {
    files: ["src/ui/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: ["**/cli/*"]
        }
      ]
    }
  }
];
