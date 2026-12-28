import { useId, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Search,
  X,
} from "lucide-react";
import { Button } from "@ui-sdk/react/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxTrigger,
  ComboboxValue,
} from "@ui-sdk/react/combobox";
import { Input } from "@ui-sdk/react/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog";

export function Action({
  children,
  icon: Icon,
  tone = "neutral",
  className = "",
  type = "button",
  ...props
}) {
  return (
    <Button
      type={type}
      className={`btn admin-btn ${tone} ${className}`}
      {...props}
    >
      {Icon && <Icon size={16} aria-hidden="true" />}
      {children}
    </Button>
  );
}

export function Dropdown({
  label,
  options,
  value,
  onChange,
  icon: Icon,
  placeholder = "Choose an option",
  showLabel = false,
  searchable = false,
  className = "",
}) {
  const items = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  );
  if (searchable || items.length > 12) {
    return (
      <SearchDropdown
        {...{
          label,
          items,
          value,
          onChange,
          Icon,
          placeholder,
          showLabel,
          className,
        }}
      />
    );
  }
  return (
    <Select
      items={items}
      value={value || null}
      onValueChange={onChange}
      placeholder={placeholder}
    >
      {showLabel && <SelectLabel className="styled-label">{label}</SelectLabel>}
      <SelectTrigger
        aria-label={showLabel ? undefined : label}
        className={`styled-trigger ${className}`}
        disabled={!items.length}
      >
        {Icon && <Icon size={15} aria-hidden="true" />}
        <SelectValue />
        <ChevronDown
          size={14}
          aria-hidden="true"
          className="dropdown-chevron"
        />
      </SelectTrigger>
      <SelectContent className="styled-popup" sideOffset={6} align="start">
        {items.map((item) => (
          <SelectItem
            key={item.value}
            value={item.value}
            disabled={item.disabled}
            className="styled-option"
          >
            <span>{item.label}</span>
            <SelectItemIndicator>
              <Check size={15} aria-hidden="true" />
            </SelectItemIndicator>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function SearchDropdown({
  label,
  items,
  value,
  onChange,
  Icon,
  placeholder,
  showLabel,
  className,
}) {
  const [anchor, setAnchor] = useState(null);
  const [query, setQuery] = useState("");
  const id = useId();
  return (
    <Combobox
      value={value || null}
      onValueChange={onChange}
      itemToLabel={(id) => items.find((item) => item.value === id)?.label ?? id}
      query={query}
      onQueryChange={setQuery}
      onOpenChange={(open) => {
        if (open) setQuery("");
      }}
      onOpenChangeComplete={(open) => {
        if (!open && document.activeElement === document.body) anchor?.focus();
      }}
    >
      {showLabel && (
        <span className="styled-label" id={id}>
          {label}
        </span>
      )}
      <ComboboxTrigger
        ref={setAnchor}
        aria-labelledby={showLabel ? id : undefined}
        aria-label={showLabel ? undefined : label}
        className={`styled-trigger ${className}`}
        disabled={!items.length}
      >
        {Icon && <Icon size={15} aria-hidden="true" />}
        <ComboboxValue>{(state) => state.label || placeholder}</ComboboxValue>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className="dropdown-chevron"
        />
      </ComboboxTrigger>
      <ComboboxContent
        anchor={anchor}
        className="styled-popup styled-search-popup"
        sideOffset={6}
        align="start"
      >
        <div className="styled-search-input">
          <Search size={15} aria-hidden="true" />
          <ComboboxInput
            autoFocus
            aria-label={"Search " + label.toLowerCase()}
            placeholder="Search…"
          />
        </div>
        <ComboboxEmpty className="styled-search-empty">
          No matching options.
        </ComboboxEmpty>
        <ComboboxList>
          {items.map((item) => (
            <ComboboxItem
              key={item.value}
              value={item.value}
              label={item.label}
              disabled={item.disabled}
              className="styled-option"
            >
              <span>{item.label}</span>
              <ComboboxItemIndicator>
                <Check size={15} aria-hidden="true" />
              </ComboboxItemIndicator>
            </ComboboxItem>
          ))}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

export function Field({
  label,
  value,
  onChange,
  options,
  type = "text",
  required = true,
  hint,
  ...props
}) {
  const id = useId();
  return (
    <div className="admin-field">
      {!options && <label htmlFor={id}>{label}</label>}
      {options ? (
        <Dropdown
          label={label}
          showLabel
          value={value}
          onChange={(value) => onChange(value || "")}
          options={options}
          {...props}
        />
      ) : (
        <Input
          id={id}
          aria-describedby={hint ? id + "-hint" : undefined}
          className="admin-input input"
          type={type}
          value={String(value ?? "")}
          onValueChange={onChange}
          autoComplete="off"
          required={required}
          {...props}
        />
      )}
      {hint && <small id={id + "-hint"}>{hint}</small>}
    </div>
  );
}

export function Panel({
  title,
  icon: Icon,
  extra,
  note,
  children,
  className = "",
}) {
  return (
    <section className={"panel admin-panel " + className}>
      <header className="admin-panel-head">
        <div>
          {Icon && <Icon size={18} aria-hidden="true" />}
          <div>
            <h2>{title}</h2>
            {note && <p>{note}</p>}
          </div>
        </div>
        {extra}
      </header>
      {children}
    </section>
  );
}

export function PageHead({ title, description, action }) {
  return (
    <div className="admin-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

export function Summary({ items }) {
  return (
    <dl className="admin-summary">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const caution = new Set([
  "Maintenance",
  "Inactive",
  "Needs review",
  "In transit",
  "Overdue",
  "Low stock",
  "Damaged",
  "Variance",
]);
const done = new Set([
  "Available",
  "Active",
  "Complete",
  "Closed",
  "Paid",
  "Confirmed",
  "Resolved",
  "Completed",
]);
export function Status({ children }) {
  return (
    <span
      className={
        "admin-status " +
        (caution.has(children)
          ? "caution"
          : done.has(children)
            ? "done"
            : "neutral")
      }
    >
      <i />
      {children}
    </span>
  );
}

export function Record({ title, detail }) {
  return (
    <span className="admin-record">
      <strong>{title}</strong>
      {detail && <small>{detail}</small>}
    </span>
  );
}

export function Empty({
  title = "No records to show",
  description,
  icon: Icon = Search,
}) {
  return (
    <div className="admin-empty">
      <Icon size={24} aria-hidden="true" />
      <strong>{title}</strong>
      {description && <p>{description}</p>}
    </div>
  );
}

export function Records({
  title,
  icon,
  rows,
  columns,
  onOpen,
  getName,
  statuses,
  status,
  searchText,
  empty,
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All statuses");
  const needle = query.trim().toLowerCase();
  const filtered = rows.filter(
    (row) =>
      (filter === "All statuses" || (status?.(row) ?? row.status) === filter) &&
      (!needle ||
        (searchText
          ? searchText(row)
          : Object.values(row)
              .filter((value) => typeof value === "string")
              .join(" ")
        )
          .toLowerCase()
          .includes(needle)),
  );
  return (
    <Panel
      title={title}
      icon={icon}
      extra={
        <span className="admin-count">
          {filtered.length} {filtered.length === 1 ? "record" : "records"}
        </span>
      }
    >
      <div className="admin-filters">
        <div className="admin-search">
          <Search size={16} aria-hidden="true" />
          <Input
            className="admin-input input"
            aria-label={"Search " + title.toLowerCase()}
            placeholder="Search records…"
            type="search"
            value={query}
            onValueChange={setQuery}
          />
        </div>
        {statuses && (
          <Dropdown
            label="Filter by status"
            options={["All statuses", ...statuses]}
            value={filter}
            onChange={setFilter}
          />
        )}
      </div>
      {filtered.length ? (
        <div className="table-scroll">
          <table className="table admin-table">
            <thead>
              <tr>
                {columns.map(([label]) => (
                  <th key={label} scope="col">
                    {label}
                  </th>
                ))}
                {onOpen && (
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  {columns.map(([label, render]) => (
                    <td key={label} data-label={label}>
                      {render(row)}
                    </td>
                  ))}
                  {onOpen && (
                    <td className="admin-row-action">
                      <Action
                        aria-label={"Open " + (getName?.(row) ?? row.id)}
                        onClick={() => onOpen(row)}
                      >
                        <ChevronRight size={16} aria-hidden="true" />
                      </Action>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title={
            query || filter !== "All statuses"
              ? "No matching records"
              : empty?.title
          }
          description={
            query || filter !== "All statuses"
              ? "Try a different search or filter."
              : empty?.description
          }
        />
      )}
    </Panel>
  );
}

export function Modal({
  title,
  description,
  close,
  children,
  variant = "center",
}) {
  const [open, setOpen] = useState(true);
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(next) => {
        if (!next) close();
      }}
    >
      <DialogBackdrop className="admin-backdrop" />
      <DialogContent className={"admin-modal command-modal-" + variant}>
        <div className="admin-modal-head">
          <div>
            <DialogTitle>{title}</DialogTitle>
            {description && (
              <DialogDescription>{description}</DialogDescription>
            )}
          </div>
          <DialogClose
            className="btn admin-btn icon-only"
            aria-label="Close dialog"
          >
            <X size={18} aria-hidden="true" />
          </DialogClose>
        </div>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function Form({
  children,
  submit,
  cancel,
  verb = "Save changes",
  error,
  danger = false,
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="admin-form-body">
        {children}
        {error && (
          <div className="admin-error" role="alert">
            <CircleAlert size={16} />
            {error}
          </div>
        )}
      </div>
      <div className="admin-modal-actions">
        <Action onClick={cancel}>Cancel</Action>
        <Action type="submit" tone={danger ? "danger" : "primary"}>
          {verb}
        </Action>
      </div>
    </form>
  );
}

export function useForm(initial, onSave) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState("");
  return {
    values,
    error,
    setError,
    field: (key) => ({
      value: values[key],
      onChange: (value) =>
        setValues((current) => ({ ...current, [key]: value })),
    }),
    submit: (action = onSave) => {
      try {
        action(values);
      } catch (error) {
        setError(error.message);
      }
    },
  };
}

export function Jump({ to, children }) {
  return (
    <a className="admin-jump" href={"#" + to}>
      {children}
      <ArrowUpRight size={14} aria-hidden="true" />
    </a>
  );
}

export function Details({ items }) {
  return (
    <dl className="admin-details">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function optionRows(rows, label) {
  return rows.map((row) => ({ value: row.id, label: label(row) }));
}
