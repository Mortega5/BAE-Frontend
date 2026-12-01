import { EditorView } from 'codemirror';
import { jsonLinter } from './code-editor.component';

describe('jsonLinter', () => {
  const lint = (doc: string) => jsonLinter()(new EditorView({ doc }));

  it('has nothing to say about an empty document: an empty field is the form\'s to ask for, not a broken JSON', () => {
    expect(lint('')).toEqual([]);
    expect(lint('  \n\t ')).toEqual([]);
  });

  it('accepts JSON', () => {
    expect(lint('{"a":1}')).toEqual([]);
  });

  it('reports JSON that is broken', () => {
    expect(lint('{ not json').length).toBeGreaterThan(0);
  });
});
