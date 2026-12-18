import { Fragment } from "react";

/**
 * Renders a policy written in Admin → Settings. Plain text only (never HTML):
 * a line starting with "## " is a heading, lines starting with "- " form a list, blank lines separate paragraphs.
 */
export function PolicyText({ text }: { text: string }) {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <>
      {blocks.map((block, i) => {
        if (block.startsWith("## ")) {
          const [heading, ...rest] = block.split("\n");
          return (
            <Fragment key={i}>
              <h2>{heading.slice(3).trim()}</h2>
              {rest.length > 0 && <Paragraph text={rest.join("\n")} />}
            </Fragment>
          );
        }
        const lines = block.split("\n");
        if (lines.every((l) => l.startsWith("- "))) {
          return (
            <ul key={i}>
              {lines.map((l, j) => (
                <li key={j}>{l.slice(2).trim()}</li>
              ))}
            </ul>
          );
        }
        return <Paragraph key={i} text={block} />;
      })}
    </>
  );
}

function Paragraph({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <p>
      {lines.map((l, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {l}
        </Fragment>
      ))}
    </p>
  );
}
