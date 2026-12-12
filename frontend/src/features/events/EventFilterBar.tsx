import type { FormEvent } from "react";
import type { EventSearchFilters } from "./events.filters";

interface EventFilterBarProps {
  visibleOnMobile: boolean;
  draftFilters: EventSearchFilters;
  validationError: string | null;
  onDraftChange: (updater: (prev: EventSearchFilters) => EventSearchFilters) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onReset: () => void;
}

export function EventFilterBar({
  visibleOnMobile,
  draftFilters,
  validationError,
  onDraftChange,
  onSubmit,
  onReset,
}: EventFilterBarProps) {
  return (
    <form
      onSubmit={onSubmit}
      aria-label="Event filters"
      className={`${
        visibleOnMobile ? "block" : "hidden"
      } rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs md:block`}
      noValidate
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label
            htmlFor="filter-venue"
            className="block text-xs font-medium text-neutral-700"
          >
            Venue or city
          </label>
          <input
            id="filter-venue"
            type="text"
            placeholder="e.g. Mumbai or Hall"
            value={draftFilters.venue}
            onChange={(event) =>
              onDraftChange((prev) => ({
                ...prev,
                venue: event.target.value,
              }))
            }
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="filter-starts-from"
            className="block text-xs font-medium text-neutral-700"
          >
            From date
          </label>
          <input
            id="filter-starts-from"
            type="date"
            value={
              draftFilters.startsFrom.includes("T")
                ? draftFilters.startsFrom.slice(0, 10)
                : draftFilters.startsFrom
            }
            onChange={(event) =>
              onDraftChange((prev) => ({
                ...prev,
                startsFrom: event.target.value,
              }))
            }
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="filter-starts-to"
            className="block text-xs font-medium text-neutral-700"
          >
            To date
          </label>
          <input
            id="filter-starts-to"
            type="date"
            value={
              draftFilters.startsTo.includes("T")
                ? draftFilters.startsTo.slice(0, 10)
                : draftFilters.startsTo
            }
            onChange={(event) =>
              onDraftChange((prev) => ({
                ...prev,
                startsTo: event.target.value,
              }))
            }
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="filter-min-price"
            className="block text-xs font-medium text-neutral-700"
          >
            Min price (₹)
          </label>
          <input
            id="filter-min-price"
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={draftFilters.minPrice}
            onChange={(event) =>
              onDraftChange((prev) => ({
                ...prev,
                minPrice: event.target.value,
              }))
            }
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="filter-max-price"
            className="block text-xs font-medium text-neutral-700"
          >
            Max price (₹)
          </label>
          <input
            id="filter-max-price"
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={draftFilters.maxPrice}
            onChange={(event) =>
              onDraftChange((prev) => ({
                ...prev,
                maxPrice: event.target.value,
              }))
            }
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
          />
        </div>
      </div>

      {validationError ? (
        <p role="alert" className="mt-3 text-sm font-medium text-rose-600">
          {validationError}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onReset}
          className="rounded-lg border border-neutral-300 px-4 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
        >
          Reset
        </button>
        <button
          type="submit"
          className="rounded-lg bg-neutral-900 px-4 py-1.5 text-sm font-semibold text-white hover:bg-neutral-800"
        >
          Apply filters
        </button>
      </div>
    </form>
  );
}
