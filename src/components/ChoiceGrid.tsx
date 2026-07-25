"use client";

import type { Choice } from "@/domain/catalog";

interface ChoiceGridProps<T extends string> {
  choices: Array<Choice<T>>;
  selected?: T;
  selectedMany?: T[];
  onSelect: (id: T) => void;
  legend: string;
  multi?: boolean;
}

export function ChoiceGrid<T extends string>({
  choices,
  selected,
  selectedMany = [],
  onSelect,
  legend,
  multi = false,
}: ChoiceGridProps<T>) {
  return (
    <fieldset className="choice-fieldset">
      <legend className="sr-only">{legend}</legend>
      <div className="choice-grid">
        {choices.map((choice) => {
          const isSelected = multi
            ? selectedMany.includes(choice.id)
            : selected === choice.id;

          return (
            <button
              aria-pressed={isSelected}
              className="choice-card"
              key={choice.id}
              onClick={() => onSelect(choice.id)}
              type="button"
            >
              <span className="choice-indicator" aria-hidden="true">
                {isSelected ? "✓" : ""}
              </span>
              <span>
                <strong>{choice.label}</strong>
                <small>{choice.description}</small>
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
