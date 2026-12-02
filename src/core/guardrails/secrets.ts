import type { GuardrailViolation, SourceFileInput } from './types.ts';

interface SecretPattern {
  id: string;
  regex: RegExp;
  message: string;
}

const SECRET_PATTERNS: SecretPattern[] = [
  {
    id: 'aws-access-key',
    regex: /\bAKIA[0-9A-Z]{16}\b/,
    message: 'Potential AWS access key detected.'
  },
  {
    id: 'github-token',
    regex: /\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/,
    message: 'Potential GitHub personal access token detected.'
  },
  {
    id: 'private-key-header',
    regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    message: 'Private cryptographic key header detected.'
  },
  {
    id: 'sk-api-token',
    regex: /\bsk-[A-Za-z0-9_-]{20,}\b/,
    message: 'Potential API secret key (sk-...) detected.'
  },
  {
    id: 'hardcoded-secret-assignment',
    regex: /\b(?:apiKey|secretKey|privateKey|authToken|password)\s*[:=]\s*['"][A-Za-z0-9_\-+=/.]{12,}['"]/,
    message: 'Hardcoded secret or credential assignment detected.'
  }
];

const FORBIDDEN_SECRET_FILENAMES = /(?:^|\/)(?:\.env(?:\..+)?|.*\.pem|.*\.key)$/i;

export function checkSecrets(files: SourceFileInput[]): GuardrailViolation[] {
  const violations: GuardrailViolation[] = [];

  for (const file of files) {
    const normalized = file.path.replace(/\\/g, '/');
    if (FORBIDDEN_SECRET_FILENAMES.test(normalized)) {
      violations.push({
        rule: 'no-secret-files',
        severity: 'error',
        file: file.path,
        line: 1,
        column: 1,
        message: `Forbidden credential file "${file.path}" must not be committed.`
      });
    }

    const lines = file.content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const lineText = lines[i];
      for (const pattern of SECRET_PATTERNS) {
        const match = pattern.regex.exec(lineText);
        if (match) {
          violations.push({
            rule: 'no-secrets',
            severity: 'error',
            file: file.path,
            line: i + 1,
            column: match.index + 1,
            message: `${pattern.message} (${pattern.id})`
          });
        }
      }
    }
  }

  return violations;
}
