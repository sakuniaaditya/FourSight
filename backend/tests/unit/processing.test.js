import { describe, expect, it } from 'vitest';
import { categorize, chunkText, sanitizeFilename, validateFile } from '../../src/modules/documents/processing.js';

const file = (name, content, mimetype = 'text/plain') => ({ originalname: name, mimetype, buffer: Buffer.isBuffer(content) ? content : Buffer.from(content) });

describe('validateFile', () => {
  it('accepts a UTF-8 text file', () => {
    expect(validateFile(file('notes.txt', 'hello society')).ext).toBe('txt');
  });

  it('rejects disallowed extensions', () => {
    expect(() => validateFile(file('evil.exe', 'MZ'))).toThrow(/Unsupported file type/);
    expect(() => validateFile(file('page.html', '<script>'))).toThrow(/Unsupported/);
  });

  it('rejects a binary renamed to .pdf (magic bytes check)', () => {
    expect(() => validateFile(file('report.pdf', Buffer.from([0x4d, 0x5a, 0x90, 0, 3]), 'application/pdf'))).toThrow(/not a valid PDF/);
  });

  it('rejects binary content in a text file', () => {
    expect(() => validateFile(file('a.txt', Buffer.from([0x68, 0x00, 0x69])))).toThrow(/binary/);
  });

  it('rejects mismatched MIME type', () => {
    expect(() => validateFile(file('a.pdf', '%PDF-1.4', 'image/png'))).toThrow(/MIME/);
  });

  it('rejects empty files', () => {
    expect(() => validateFile(file('a.txt', ''))).toThrow(/empty/);
  });
});

describe('sanitizeFilename', () => {
  it('strips path traversal and unsafe characters', () => {
    expect(sanitizeFilename('../../etc/passwd')).toBe('passwd');
    expect(sanitizeFilename('..\\..\\win.ini')).toBe('win.ini');
    expect(sanitizeFilename('a<b>"c".txt')).toBe('a_b__c_.txt');
  });
});

describe('chunkText', () => {
  it('chunks long text with section headings preserved', () => {
    const text = `# Report\n\n## Vendors\n\n${'Pulsewave handled sound. '.repeat(40)}\n\n## Lessons learned\n\n${'Always submit gate passes early. '.repeat(40)}`;
    const chunks = chunkText(text);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.text.length <= 1200)).toBe(true);
    expect(chunks.some((c) => c.section === 'Lessons learned')).toBe(true);
    expect(chunks.map((c) => c.index)).toEqual(chunks.map((_, i) => i));
  });
});

describe('categorize', () => {
  it('classifies documents by content', () => {
    expect(categorize('Budget: expense ₹ 20,000 income balance', 'FY budget')).toBe('budget');
    expect(categorize('Post-event report. Attendance 300. Lessons learned: ...', 'Fest report')).toBe('event_report');
    expect(categorize('Sponsorship MoU deliverables for the title sponsor', '')).toBe('sponsorship');
    expect(categorize('random words', '')).toBe('other');
  });
});
