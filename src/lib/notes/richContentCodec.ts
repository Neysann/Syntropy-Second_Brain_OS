// ===================================================================
// Conversion bidirectionnelle Markdown <-> HTML structuré TipTap
// - Garantit une compatibilité totale avec les anciennes notes Markdown
// - Maintient `note.content` en Markdown lisible (recherche, E.V.R.I.S., exports)
// ===================================================================

export interface DocumentOutlineItem {
  id: string;
  level: 1 | 2 | 3;
  text: string;
  pos: number;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(text: string): string {
  return escapeHtml(text).replace(/'/g, '&#39;');
}

function convertInlineMarkdown(raw: string): string {
  // Protéger d'abord le code inline `...` et les formules $...$
  const tokens: string[] = [];
  const stash = (html: string) => {
    const idx = tokens.push(html) - 1;
    return `\u0000TOK${idx}\u0000`;
  };

  let s = raw;

  // Code inline
  s = s.replace(/`([^`]+)`/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`));

  // Formules math en ligne $...$ (hors $$)
  s = s.replace(/\$(?!\$)([^$\n]+?)\$/g, (_, latex) => {
    const trimmed = latex.trim();
    if (!trimmed) return '';
    return stash(`<span data-type="math-inline" data-latex="${escapeAttr(trimmed)}">$${escapeHtml(trimmed)}$</span>`);
  });

  // Images ![alt](src)
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => {
    const safeSrc = /^(https?:|data:image\/|\/)/i.test(src.trim()) ? src.trim() : '';
    if (!safeSrc) return escapeHtml(alt);
    return stash(`<img src="${escapeAttr(safeSrc)}" alt="${escapeAttr(alt)}" />`);
  });

  // Liens [label](url)
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const safeUrl = /^(https?:|mailto:|\/|#)/i.test(url.trim()) ? url.trim() : '#';
    return stash(`<a href="${escapeAttr(safeUrl)}">${escapeHtml(label)}</a>`);
  });

  // Échapper le reste du HTML brut
  s = escapeHtml(s);

  // Gras + italique, gras, italique, barré
  s = s.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  s = s.replace(/~~([^~]+)~~/g, '<s>$1</s>');

  // Restituer les tokens protégés
  s = s.replace(/\u0000TOK(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] ?? '');

  return s;
}

function parseTableRows(lines: string[]): string {
  const splitRow = (line: string) =>
    line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim());

  const headerCells = splitRow(lines[0]);
  const hasSeparator = lines.length > 1 && /^[\s|:\-]+$/.test(lines[1]);
  const bodyLines = hasSeparator ? lines.slice(2) : lines.slice(1);

  const thead = `<tr>${headerCells.map((c) => `<th><p>${convertInlineMarkdown(c)}</p></th>`).join('')}</tr>`;
  const tbody = bodyLines
    .map((line) => {
      const cells = splitRow(line);
      return `<tr>${headerCells
        .map((_, idx) => `<td><p>${convertInlineMarkdown(cells[idx] ?? '')}</p></td>`)
        .join('')}</tr>`;
    })
    .join('');

  return `<table><thead>${thead}</thead><tbody>${tbody}</tbody></table>`;
}

/**
 * Convertit un contenu Markdown Syntropy en HTML compatible TipTap (WYSIWYG).
 */
export function markdownToEditorHtml(markdown: string): string {
  if (!markdown || !markdown.trim()) return '<p></p>';

  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Ligne vide
    if (!trimmed) {
      i++;
      continue;
    }

    // Marqueur d'ancien bloc manuscrit ignoré proprement en édition clavier
    if (/^@@ink:[\w-]+@@$/.test(trimmed)) {
      out.push(`<div data-type="callout" data-callout-type="note"><p><em>Bloc manuscrit conservé dans la note d'origine.</em></p></div>`);
      i++;
      continue;
    }

    // Bloc de code ```lang ... ```
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // fermer ```
      const langAttr = lang ? ` class="language-${escapeAttr(lang)}"` : '';
      out.push(`<pre><code${langAttr}>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    // Bloc math $$ ... $$
    if (trimmed.startsWith('$$')) {
      if (trimmed.endsWith('$$') && trimmed.length > 4) {
        const latex = trimmed.slice(2, -2).trim();
        out.push(`<div data-type="math-block" data-latex="${escapeAttr(latex)}"></div>`);
        i++;
        continue;
      }
      const mathLines: string[] = [];
      const firstRest = trimmed.slice(2).trim();
      if (firstRest) mathLines.push(firstRest);
      i++;
      while (i < lines.length && !lines[i].trim().endsWith('$$')) {
        mathLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) {
        const last = lines[i].trim().slice(0, -2).trim();
        if (last) mathLines.push(last);
        i++;
      }
      const latex = mathLines.join('\n').trim();
      if (latex) {
        out.push(`<div data-type="math-block" data-latex="${escapeAttr(latex)}"></div>`);
      }
      continue;
    }

    // Séparateur horizontal ---
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      out.push('<hr />');
      i++;
      continue;
    }

    // Titres # ... ######
    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = Math.min(3, headingMatch[1].length);
      out.push(`<h${level}>${convertInlineMarkdown(headingMatch[2])}</h${level}>`);
      i++;
      continue;
    }

    // Tableau Markdown
    if (trimmed.includes('|') && i + 1 < lines.length && /^[\s|:\-]+$/.test(lines[i + 1].trim())) {
      const tableLines: string[] = [line];
      i++;
      while (i < lines.length && lines[i].trim().includes('|')) {
        tableLines.push(lines[i]);
        i++;
      }
      out.push(parseTableRows(tableLines));
      continue;
    }

    // Citation >
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      out.push(`<blockquote>${quoteLines.map((ql) => `<p>${convertInlineMarkdown(ql)}</p>`).join('')}</blockquote>`);
      continue;
    }

    // Liste de tâches - [ ] / - [x]
    if (/^[-*+]\s+\[([ xX])\]\s*/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+\[([ xX])\]\s*/.test(lines[i].trim())) {
        const m = /^[-*+]\s+\[([ xX])\]\s*(.*)$/.exec(lines[i].trim())!;
        const checked = m[1].toLowerCase() === 'x';
        items.push(`<li data-type="taskItem" data-checked="${checked ? 'true' : 'false'}"><p>${convertInlineMarkdown(m[2])}</p></li>`);
        i++;
      }
      out.push(`<ul data-type="taskList">${items.join('')}</ul>`);
      continue;
    }

    // Liste à puces
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim()) && !/^[-*+]\s+\[([ xX])\]/.test(lines[i].trim())) {
        items.push(`<li><p>${convertInlineMarkdown(lines[i].trim().replace(/^[-*+]\s+/, ''))}</p></li>`);
        i++;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Liste numérotée
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li><p>${convertInlineMarkdown(lines[i].trim().replace(/^\d+\.\s+/, ''))}</p></li>`);
        i++;
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Paragraphe standard — chaque ligne devient son propre <p> pour que
    // les listes, puces, titres et alignements ne s'appliquent qu'à la ligne courante
    out.push(`<p>${convertInlineMarkdown(trimmed)}</p>`);
    i++;
  }

  return out.join('') || '<p></p>';
}

/**
 * Découpe les anciens paragraphes contenant des `<br>` (ex: notes converties en v3.0.6/3.0.7)
 * en vrais `<p>` séparés afin que les listes / puces / titres ne ciblent que la ligne courante.
 */
export function normalizeHardBreaksToParagraphs(html: string): string {
  if (typeof window === 'undefined' || !html || !/<br\s*\/?>/i.test(html)) {
    return html;
  }
  const container = document.createElement('div');
  container.innerHTML = html;

  const splitTargets = Array.from(container.querySelectorAll('p'));
  for (const p of splitTargets) {
    // Ne pas toucher aux paragraphes vides ou sans <br>
    if (!p.querySelector('br')) continue;
    // Dans une cellule de tableau ou un bloc de citation / liste, laisser tel quel si imbriqué complexe
    if (p.closest('li, td, th')) continue;
    const parts = p.innerHTML.split(/<br\s*\/?>/i);
    if (parts.length <= 1) continue;
    const frag = document.createDocumentFragment();
    for (const part of parts) {
      const nextP = document.createElement('p');
      if (p.getAttribute('style')) nextP.setAttribute('style', p.getAttribute('style')!);
      nextP.innerHTML = part.trim() ? part : '';
      frag.appendChild(nextP);
    }
    p.replaceWith(frag);
  }
  return container.innerHTML;
}

/**
 * Convertit le HTML produit par TipTap en Markdown propre pour `note.content`
 * (compatible recherche, E.V.R.I.S., QuickNotesWidget et export .md/.tex).
 */
export function editorHtmlToMarkdown(html: string): string {
  if (typeof window === 'undefined' || !html) return '';
  const container = document.createElement('div');
  container.innerHTML = html;

  const serializeInline = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent || '';
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (el.dataset.type === 'math-inline') {
      return `$${el.dataset.latex || ''}$`;
    }
    if (tag === 'br') return '\n';
    if (tag === 'img') {
      return `![${el.getAttribute('alt') || ''}](${el.getAttribute('src') || ''})`;
    }

    const inner = Array.from(el.childNodes).map(serializeInline).join('');
    if (tag === 'strong' || tag === 'b') return `**${inner}**`;
    if (tag === 'em' || tag === 'i') return `*${inner}*`;
    if (tag === 's' || tag === 'del' || tag === 'strike') return `~~${inner}~~`;
    if (tag === 'code') return `\`${inner}\``;
    if (tag === 'a') return `[${inner}](${el.getAttribute('href') || ''})`;
    return inner;
  };

  const serializeBlock = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent || '').trim();
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (el.dataset.type === 'math-block') {
      return `$$\n${el.dataset.latex || ''}\n$$`;
    }

    if (el.dataset.type === 'callout') {
      const labelMap: Record<string, string> = {
        note: 'Remarque',
        definition: 'Définition',
        theorem: 'Théorème',
        alert: 'Alerte',
      };
      const label = labelMap[el.dataset.calloutType || 'note'] || 'Remarque';
      const body = Array.from(el.childNodes)
        .map(serializeBlock)
        .filter(Boolean)
        .join('\n')
        .split('\n')
        .map((l) => `> ${l}`)
        .join('\n');
      return `> **${label}**\n${body}`;
    }

    if (/^h[1-6]$/.test(tag)) {
      const lvl = Number(tag[1]);
      return `${'#'.repeat(lvl)} ${Array.from(el.childNodes).map(serializeInline).join('')}`;
    }
    if (tag === 'p') {
      return Array.from(el.childNodes).map(serializeInline).join('');
    }
    if (tag === 'hr') return '---';
    if (tag === 'pre') {
      const code = el.querySelector('code');
      const cls = code?.className || '';
      const langMatch = /language-([\w-]+)/.exec(cls);
      return `\`\`\`${langMatch ? langMatch[1] : ''}\n${code?.textContent || el.textContent || ''}\n\`\`\``;
    }
    if (tag === 'blockquote') {
      return Array.from(el.childNodes)
        .map(serializeBlock)
        .filter(Boolean)
        .join('\n')
        .split('\n')
        .map((l) => `> ${l}`)
        .join('\n');
    }
    if (tag === 'ul' && el.dataset.type === 'taskList') {
      return Array.from(el.children)
        .map((li) => {
          const checked = (li as HTMLElement).dataset.checked === 'true';
          const text = Array.from(li.childNodes).map(serializeBlock).filter(Boolean).join(' ');
          return `- [${checked ? 'x' : ' '}] ${text}`;
        })
        .join('\n');
    }
    if (tag === 'ul') {
      return Array.from(el.children)
        .map((li) => `- ${Array.from(li.childNodes).map(serializeBlock).filter(Boolean).join(' ')}`)
        .join('\n');
    }
    if (tag === 'ol') {
      return Array.from(el.children)
        .map((li, idx) => `${idx + 1}. ${Array.from(li.childNodes).map(serializeBlock).filter(Boolean).join(' ')}`)
        .join('\n');
    }
    if (tag === 'table') {
      const rows = Array.from(el.querySelectorAll('tr'));
      if (rows.length === 0) return '';
      const formatRow = (tr: Element) =>
        `| ${Array.from(tr.children)
          .map((cell) => Array.from(cell.childNodes).map(serializeInline).join('').replace(/\n/g, ' ').trim())
          .join(' | ')} |`;
      const header = formatRow(rows[0]);
      const cols = rows[0].children.length || 1;
      const sep = `| ${Array(cols).fill('---').join(' | ')} |`;
      const body = rows.slice(1).map(formatRow);
      return [header, sep, ...body].join('\n');
    }
    if (tag === 'img') {
      return `![${el.getAttribute('alt') || ''}](${el.getAttribute('src') || ''})`;
    }

    return Array.from(el.childNodes).map(serializeBlock).filter(Boolean).join('\n\n');
  };

  return Array.from(container.childNodes)
    .map(serializeBlock)
    .filter((block) => block.length > 0)
    .join('\n\n')
    .trim();
}
