/**
 * Éditeur SQL CodeMirror 6 (dialecte PostgreSQL, autocomplétion du schéma).
 * Ctrl/Cmd+Entrée = Run, Ctrl/Cmd+Maj+Entrée = Submit.
 */
import { PostgreSQL, sql } from '@codemirror/lang-sql';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { basicSetup } from 'codemirror';
import { useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { Ref } from 'react';

export interface SqlEditorHandle {
  focus(): void;
  /** Place le curseur à une position 1-based (erreur SQL). */
  goTo(position: number): void;
  setValue(text: string): void;
  getValue(): string;
}

interface SqlEditorProps {
  initialValue: string;
  onChange(value: string): void;
  onRun(): void;
  onSubmit(): void;
  /** Tables → colonnes, pour l'autocomplétion. */
  schema: Record<string, string[]>;
  ref?: Ref<SqlEditorHandle>;
  label: string;
}

const highlight = HighlightStyle.define([
  { tag: t.keyword, color: 'var(--syn-keyword)', fontWeight: '600' },
  { tag: [t.string, t.special(t.string)], color: 'var(--syn-string)' },
  { tag: [t.number, t.bool, t.null], color: 'var(--syn-number)' },
  { tag: [t.lineComment, t.blockComment, t.comment], color: 'var(--syn-comment)', fontStyle: 'italic' },
  { tag: [t.typeName, t.standard(t.name)], color: 'var(--syn-type)' },
  { tag: [t.operator, t.punctuation], color: 'var(--text)' },
]);

const theme = EditorView.theme({
  '&': { backgroundColor: 'var(--editor-bg)', color: 'var(--text-h)', fontSize: '0.95rem' },
  '.cm-content': { fontFamily: 'var(--mono)', caretColor: 'var(--text-h)', minHeight: '9rem' },
  '.cm-scroller': { fontFamily: 'var(--mono)' },
  '.cm-gutters': { backgroundColor: 'var(--surface-2)', color: 'var(--muted)', border: 'none' },
  '.cm-activeLine': { backgroundColor: 'var(--active-line)' },
  '.cm-activeLineGutter': { backgroundColor: 'var(--active-line)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'var(--selection)' },
  '&.cm-focused': { outline: '2px solid var(--focus)' },
  '.cm-tooltip': { backgroundColor: 'var(--surface)', color: 'var(--text-h)', border: '1px solid var(--border)' },
  '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: 'var(--accent)', color: 'var(--on-accent)' },
  '.cm-placeholder': { color: 'var(--muted)' },
});

export function SqlEditor({ initialValue, onChange, onRun, onSubmit, schema, ref, label }: SqlEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const langConf = useRef(new Compartment());
  // Valeurs de création (l'éditeur est recréé par la page via `key`).
  const init = useRef({ initialValue, label });
  // Callbacks toujours à jour sans recréer l'éditeur.
  const cb = useRef({ onChange, onRun, onSubmit });
  useLayoutEffect(() => {
    cb.current = { onChange, onRun, onSubmit };
  });

  useEffect(() => {
    if (!host.current) return;
    const v = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: init.current.initialValue,
        extensions: [
          Prec.highest(
            keymap.of([
              { key: 'Mod-Shift-Enter', run: () => (cb.current.onSubmit(), true) },
              { key: 'Mod-Enter', run: () => (cb.current.onRun(), true) },
            ]),
          ),
          basicSetup,
          langConf.current.of(sql({ dialect: PostgreSQL, upperCaseKeywords: true })),
          syntaxHighlighting(highlight),
          theme,
          placeholder('Écris ta requête SELECT ici…'),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ 'aria-label': init.current.label }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) cb.current.onChange(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = v;
    return () => {
      v.destroy();
      view.current = null;
    };
    // L'éditeur n'est créé qu'une fois ; la page le recrée via `key` à chaque exercice.
  }, []);

  useEffect(() => {
    view.current?.dispatch({
      effects: langConf.current.reconfigure(sql({ dialect: PostgreSQL, schema, upperCaseKeywords: true })),
    });
  }, [schema]);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => view.current?.focus(),
      getValue: () => view.current?.state.doc.toString() ?? '',
      setValue(text) {
        const v = view.current;
        if (v) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: text } });
      },
      goTo(position) {
        const v = view.current;
        if (!v) return;
        const pos = Math.max(0, Math.min(v.state.doc.length, position - 1));
        v.dispatch({ selection: { anchor: pos }, scrollIntoView: true });
        v.focus();
      },
    }),
    [],
  );

  return <div ref={host} className="sql-editor" />;
}
