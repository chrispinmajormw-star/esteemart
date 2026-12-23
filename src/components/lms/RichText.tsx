import React, { useEffect } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import { TableKit } from '@tiptap/extension-table';
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  SquareCode,
  Table2,
  Underline,
  Undo2,
} from 'lucide-react';

// =====================================================================
// Rich text for lesson notes, exercises and assignment briefs:
// headings, lists, tables, links, images (by https link), code.
// Saves as HTML; what students see is cleaned again before showing.
// =====================================================================

interface Props {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  compact?: boolean;
}

const Btn: React.FC<{ on?: boolean; label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean }> = ({ on, label, onClick, children, disabled }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    aria-pressed={on}
    disabled={disabled}
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    className={`p-1.5 rounded-md cursor-pointer disabled:opacity-40 ${on ? 'bg-[#071C41] text-white' : 'text-slate-600 hover:bg-slate-100'}`}
  >
    {children}
  </button>
);

export const RichText: React.FC<Props> = ({ value, onChange, placeholder = 'Write here…', compact }) => {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true, protocols: ['https', 'mailto'] } }),
      Image,
      TableKit.configure({ table: { resizable: false } }),
    ],
    content: value || '',
    editorProps: {
      attributes: { class: `lms-prose ${compact ? 'lms-prose-tight' : ''} px-4 py-3`, 'aria-label': placeholder, 'data-placeholder': placeholder },
    },
    onUpdate: ({ editor: ed }) => onChange(ed.isEmpty ? '' : ed.getHTML()),
    immediatelyRender: true,
  });

  // a different block was loaded into the same editor
  useEffect(() => {
    if (editor && value !== editor.getHTML() && !(editor.isEmpty && !value)) editor.commands.setContent(value || '', { emitUpdate: false });
  }, [value, editor]);

  const st = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            b: e.isActive('bold'),
            i: e.isActive('italic'),
            u: e.isActive('underline'),
            h2: e.isActive('heading', { level: 2 }),
            h3: e.isActive('heading', { level: 3 }),
            ul: e.isActive('bulletList'),
            ol: e.isActive('orderedList'),
            q: e.isActive('blockquote'),
            code: e.isActive('code'),
            pre: e.isActive('codeBlock'),
            link: e.isActive('link'),
            table: e.isActive('table'),
            undo: e.can().undo(),
            redo: e.can().redo(),
          }
        : null,
  });
  if (!editor || !st) return null;

  const link = () => {
    const prev = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Link address (https://…). Leave empty to remove the link.', prev || 'https://');
    if (url === null) return;
    if (!url.trim()) return editor.chain().focus().unsetLink().run();
    if (!/^(https:\/\/|mailto:)/i.test(url.trim())) return window.alert('Links must start with https://');
    editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
  };
  const image = () => {
    const url = window.prompt('Image address (https://…). To upload an image from your computer, add an Image block instead.');
    if (!url) return;
    if (!/^https:\/\//i.test(url.trim())) return window.alert('Image links must start with https://');
    editor.chain().focus().setImage({ src: url.trim() }).run();
  };

  return (
    <div className="lms-editor rounded-xl border border-[#D6E4F3] bg-white focus-within:border-[#0690CF] focus-within:ring-2 focus-within:ring-sky-100">
      <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 border-b border-[#E6EEF7] bg-[#FBFDFF] rounded-t-xl" role="toolbar" aria-label="Formatting">
        <Btn label="Heading" on={st.h2} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 className="w-4 h-4" /></Btn>
        <Btn label="Sub-heading" on={st.h3} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}><Heading3 className="w-4 h-4" /></Btn>
        <span className="w-px h-5 bg-slate-200 mx-1" />
        <Btn label="Bold" on={st.b} onClick={() => editor.chain().focus().toggleBold().run()}><Bold className="w-4 h-4" /></Btn>
        <Btn label="Italic" on={st.i} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic className="w-4 h-4" /></Btn>
        <Btn label="Underline" on={st.u} onClick={() => editor.chain().focus().toggleUnderline().run()}><Underline className="w-4 h-4" /></Btn>
        <Btn label="Link" on={st.link} onClick={link}><Link2 className="w-4 h-4" /></Btn>
        <span className="w-px h-5 bg-slate-200 mx-1" />
        <Btn label="Bulleted list" on={st.ul} onClick={() => editor.chain().focus().toggleBulletList().run()}><List className="w-4 h-4" /></Btn>
        <Btn label="Numbered list" on={st.ol} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered className="w-4 h-4" /></Btn>
        <Btn label="Quote" on={st.q} onClick={() => editor.chain().focus().toggleBlockquote().run()}><Quote className="w-4 h-4" /></Btn>
        <Btn label="Inline code" on={st.code} onClick={() => editor.chain().focus().toggleCode().run()}><Code className="w-4 h-4" /></Btn>
        <Btn label="Code block" on={st.pre} onClick={() => editor.chain().focus().toggleCodeBlock().run()}><SquareCode className="w-4 h-4" /></Btn>
        <Btn label="Divider" onClick={() => editor.chain().focus().setHorizontalRule().run()}><Minus className="w-4 h-4" /></Btn>
        {!compact && (
          <>
            <span className="w-px h-5 bg-slate-200 mx-1" />
            <Btn label="Insert table" on={st.table} onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><Table2 className="w-4 h-4" /></Btn>
            {st.table && (
              <span className="inline-flex items-center gap-1 text-[12px]">
                <button type="button" onClick={() => editor.chain().focus().addRowAfter().run()} className="px-1.5 py-1 rounded hover:bg-slate-100 cursor-pointer">+ row</button>
                <button type="button" onClick={() => editor.chain().focus().addColumnAfter().run()} className="px-1.5 py-1 rounded hover:bg-slate-100 cursor-pointer">+ column</button>
                <button type="button" onClick={() => editor.chain().focus().deleteRow().run()} className="px-1.5 py-1 rounded hover:bg-slate-100 cursor-pointer">− row</button>
                <button type="button" onClick={() => editor.chain().focus().deleteColumn().run()} className="px-1.5 py-1 rounded hover:bg-slate-100 cursor-pointer">− column</button>
                <button type="button" onClick={() => editor.chain().focus().deleteTable().run()} className="px-1.5 py-1 rounded text-rose-600 hover:bg-rose-50 cursor-pointer">delete table</button>
              </span>
            )}
            <button type="button" onClick={image} className="px-2 py-1 rounded-md text-[12px] text-slate-600 hover:bg-slate-100 cursor-pointer">Image link</button>
          </>
        )}
        <span className="flex-1" />
        <Btn label="Undo" disabled={!st.undo} onClick={() => editor.chain().focus().undo().run()}><Undo2 className="w-4 h-4" /></Btn>
        <Btn label="Redo" disabled={!st.redo} onClick={() => editor.chain().focus().redo().run()}><Redo2 className="w-4 h-4" /></Btn>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
};
