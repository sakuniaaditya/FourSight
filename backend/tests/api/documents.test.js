import { beforeAll, describe, expect, it } from 'vitest';
import { setupApp, EMAILS } from '../helpers.js';

let ctx;
let base;
beforeAll(async () => {
  ctx = await setupApp();
  base = `/api/orgs/${ctx.auroraId}/documents`;
});

const minimalPdf = () => {
  // Tiny valid PDF containing the text "Hello Vault PDF extraction works fine"
  const content = 'BT /F1 12 Tf 72 712 Td (Hello Vault PDF extraction works fine for the society) Tj ET';
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, 'latin1');
};

describe('document library', () => {
  it('uploads, extracts, categorizes and indexes a text document', async () => {
    const sara = await ctx.as(EMAILS.sara);
    const res = await sara
      .post(base)
      .field('title', 'Workshop Vendor Quotation Notes')
      .field('visibility', 'leadership')
      .attach('file', Buffer.from('# Quotation\n\nVendor quotation from PrintHive for workshop certificates. Invoice terms 30 days. Supplier contact via email.'), 'quotes.md');
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('indexed');
    expect(res.body.category).toBe('vendor');
    expect(res.body.chunkCount).toBeGreaterThan(0);
    expect(res.body).not.toHaveProperty('storageKey');
  });

  it('extracts text from a PDF upload', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const res = await riya.post(base).attach('file', minimalPdf(), { filename: 'hello.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('indexed');
    const detail = await riya.get(`${base}/${res.body.id}`);
    expect(detail.body.preview).toMatch(/Hello Vault PDF extraction/);
  });

  it('rejects unsupported file types and spoofed PDFs', async () => {
    const riya = await ctx.as(EMAILS.riya);
    expect((await riya.post(base).attach('file', Buffer.from('MZ\x90\x00'), 'tool.exe')).status).toBe(415);
    expect((await riya.post(base).attach('file', Buffer.from('not a pdf at all'), { filename: 'fake.pdf', contentType: 'application/pdf' })).status).toBe(415);
  });

  it('rejects files above the size limit', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const big = Buffer.alloc(11 * 1024 * 1024, 'a');
    const res = await riya.post(base).attach('file', big, 'big.txt');
    expect(res.status).toBe(413);
  });

  it('an event lead cannot upload a finance-only document', async () => {
    const sara = await ctx.as(EMAILS.sara);
    const res = await sara.post(base).field('visibility', 'finance').attach('file', Buffer.from('budget numbers for the fest'), 'b.txt');
    expect(res.status).toBe(403);
  });

  it('hides restricted documents from roles without access (list, get, download)', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const all = (await riya.get(`${base}?pageSize=100`)).body.items;
    const finance = all.find((d) => d.visibility === 'finance');
    const exec = all.find((d) => d.visibility === 'executive');
    expect(finance && exec).toBeTruthy();

    const neel = await ctx.as(EMAILS.neel);
    const visible = (await neel.get(`${base}?pageSize=100`)).body.items;
    expect(visible.every((d) => d.visibility === 'all')).toBe(true);
    expect((await neel.get(`${base}/${finance.id}`)).status).toBe(404);
    expect((await neel.get(`${base}/${finance.id}/download`)).status).toBe(404);

    const kabir = await ctx.as(EMAILS.kabir);
    expect((await kabir.get(`${base}/${exec.id}`)).status).toBe(404);
  });

  it('downloads a permitted document and records an audit entry', async () => {
    const neel = await ctx.as(EMAILS.neel);
    const doc = (await neel.get(base)).body.items[0];
    const res = await neel.get(`${base}/${doc.id}/download`);
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toMatch(/attachment/);
    const arjun = await ctx.as(EMAILS.arjun);
    const audit = (await arjun.get(`/api/orgs/${ctx.auroraId}/audit?action=document.downloaded`)).body.items;
    expect(audit.length).toBeGreaterThan(0);
  });

  it('supports search, category filter and pagination', async () => {
    const riya = await ctx.as(EMAILS.riya);
    const res = await riya.get(`${base}?q=spectra&category=event_report&pageSize=1`);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.total).toBeGreaterThanOrEqual(2);
    expect(res.body.totalPages).toBeGreaterThanOrEqual(2);
  });

  it('deletes a document and removes it from AI retrieval', async () => {
    const kabir = await ctx.as(EMAILS.kabir);
    const up = await kabir.post(base).attach('file', Buffer.from('The secret mascot of the society is a purple quokka named Zuzu who attends every fest.'), 'mascot.txt');
    let ask = await kabir.post(`/api/orgs/${ctx.auroraId}/ai/ask`).send({ question: 'What is the society mascot quokka called?' });
    expect(ask.body.citations.map((c) => c.documentId)).toContain(up.body.id);
    expect((await kabir.delete(`${base}/${up.body.id}`)).status).toBe(204);
    ask = await kabir.post(`/api/orgs/${ctx.auroraId}/ai/ask`).send({ question: 'What is the society mascot quokka called?' });
    expect(ask.body.citations.map((c) => c.documentId)).not.toContain(up.body.id);
  });
});
