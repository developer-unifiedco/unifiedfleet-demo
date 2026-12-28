"use client";

import { useState } from "react";
import { Columns3, List, Search } from "lucide-react";

export function BoardToolbar({
  query,
  onQueryChange,
  board,
  onViewChange,
  label,
}) {
  return (
    <div className="board-toolbar">
      <label className="city-search">
        <Search size={15} aria-hidden="true" />
        <input
          type="search"
          aria-label={label}
          placeholder={label + "…"}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </label>
      <div className="board-view-toggle" aria-label="View mode">
        <button
          type="button"
          aria-pressed={board}
          onClick={() => onViewChange(true)}
        >
          <Columns3 size={15} aria-hidden="true" />
          Board
        </button>
        <button
          type="button"
          aria-pressed={!board}
          onClick={() => onViewChange(false)}
        >
          <List size={15} aria-hidden="true" />
          Table
        </button>
      </div>
    </div>
  );
}

export function DispatchBoard({ columns, rows, stage, canMove, move, render }) {
  const [dragged, setDragged] = useState(null);
  const [over, setOver] = useState(null);
  function endDrag() {
    setDragged(null);
    setOver(null);
  }
  return (
    <div className="dispatch-board" style={{ "--lanes": columns.length }}>
      {columns.map(({ label, detail, color }) => {
        const entries = rows.filter((row) => stage(row) === label);
        const accepts = dragged && canMove(dragged, label);
        return (
          <section
            key={label}
            className="command-card dispatch-lane"
            data-over={over === label || undefined}
            onDragOver={(event) => {
              if (!accepts) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              setOver(label);
            }}
            onDragLeave={(event) => {
              if (
                !(event.relatedTarget instanceof Node) ||
                !event.currentTarget.contains(event.relatedTarget)
              )
                setOver(null);
            }}
            onDrop={(event) => {
              if (!accepts) return;
              event.preventDefault();
              move(dragged, label);
              endDrag();
            }}
          >
            <header>
              <h2>
                <i style={{ "--tone": color }} aria-hidden="true" />
                {label}
              </h2>
              <span>{entries.length}</span>
              <p>{detail}</p>
            </header>
            <div className="dispatch-lane-list">
              {entries.length ? (
                entries.map((row) => (
                  <article
                    key={row.id}
                    className="dispatch-record"
                    draggable={columns.some((column) =>
                      canMove(row, column.label),
                    )}
                    onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", row.id);
                      setDragged(row);
                    }}
                    onDragEnd={endDrag}
                    data-dragging={dragged?.id === row.id || undefined}
                  >
                    {render(row)}
                  </article>
                ))
              ) : (
                <p className="dispatch-empty">Nothing here right now.</p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
