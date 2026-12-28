import { useState } from "react";
import { Download, Plus, ShieldCheck } from "lucide-react";
import {
  Action,
  Field,
  Form,
  Modal,
  PageHead,
  Record,
  Records,
  Status,
  Summary,
  useForm,
} from "../components/AdminUI";
import { groups } from "../demo";
import {
  AppearanceSettings,
  MapSettings,
  Shortcuts,
} from "../components/DashboardPreferences";
import { CardHeading } from "../components/OverviewCards";
import { idFor, moduleKeys, replace, slug } from "../workspace";

function UserForm({ db, commit, preview, close, row }) {
  const form = useForm(
    row ?? { name: "", email: "", status: "Active", permissions: [] },
    (values) => {
      const name = values.name.trim(),
        email = values.email.trim().toLowerCase();
      if (!name || !email) throw new Error("Enter a name and email address.");
      if (
        db.users.some(
          (user) => user.id !== row?.id && user.email.toLowerCase() === email,
        )
      )
        throw new Error("That email address is already in the directory.");
      const user = {
        ...values,
        name,
        email,
        id: row?.id ?? idFor(db.users, "USR-"),
        role: row?.role ?? "Admin",
      };
      if (user.role === "Super Admin") {
        user.status = "Active";
        user.permissions = moduleKeys;
      }
      commit(
        { ...db, users: replace(db.users, user) },
        row ? "Admin access saved." : "Admin added.",
      );
      close();
    },
  );
  const isSuper = row?.role === "Super Admin";
  const isAdmin = row?.role === "Admin";
  return (
    <Modal
      title={
        row
          ? isSuper
            ? "Super Admin profile"
            : "Manage admin"
          : "Add an admin"
      }
      description={
        isSuper
          ? "The primary Super Admin always has full workspace access."
          : "Choose the modules this admin can access in the demo."
      }
      close={close}
    >
      <Form
        submit={form.submit}
        error={form.error}
        cancel={close}
        verb={row ? "Save changes" : "Create admin"}
      >
        <div className="admin-field-grid">
          <Field label="Full name" {...form.field("name")} />
          <Field label="Email address" type="email" {...form.field("email")} />
          {!isSuper && (
            <Field
              label="Account status"
              options={["Active", "Inactive"]}
              {...form.field("status")}
            />
          )}
        </div>
        {!isSuper && (
          <fieldset className="permissions">
            <legend>Module access</legend>
            <p>Fleet overview is available to every active admin.</p>
            {groups.map((group) => (
              <div key={group.name}>
                <strong>{group.name}</strong>
                <div>
                  {group.items
                    .filter(([name]) => moduleKeys.includes(slug(name)))
                    .map(([name]) => {
                      const key = slug(name),
                        selected = form.values.permissions.includes(key);
                      return (
                        <label key={key}>
                          <input
                            type="checkbox"
                            className="checkbox"
                            checked={selected}
                            onChange={() =>
                              form
                                .field("permissions")
                                .onChange(
                                  selected
                                    ? form.values.permissions.filter(
                                        (item) => item !== key,
                                      )
                                    : [...form.values.permissions, key],
                                )
                            }
                          />
                          {name}
                        </label>
                      );
                    })}
                </div>
              </div>
            ))}
          </fieldset>
        )}
        {isAdmin && row.status === "Active" && (
          <Action
            onClick={() => {
              close();
              preview(row.id);
            }}
          >
            Preview saved access
          </Action>
        )}
      </Form>
    </Modal>
  );
}

export function Users({ db, commit, preview }) {
  const [open, setOpen] = useState(null);
  return (
    <>
      <PageHead
        title="Users & roles"
        description="Manage demo admins and preview their workspace access."
        action={
          <Action tone="primary" icon={Plus} onClick={() => setOpen("new")}>
            Add admin
          </Action>
        }
      />
      <Summary
        items={[
          ["Super Admins", 1],
          [
            "Active admins",
            db.users.filter(
              (row) => row.role === "Admin" && row.status === "Active",
            ).length,
          ],
          [
            "Inactive admins",
            db.users.filter((row) => row.status === "Inactive").length,
          ],
        ]}
      />
      <Records
        title="Admin directory"
        icon={ShieldCheck}
        rows={db.users}
        statuses={["Active", "Inactive"]}
        onOpen={setOpen}
        getName={(row) => row.name}
        columns={[
          ["Name", (row) => <Record title={row.name} detail={row.email} />],
          ["Role", (row) => row.role],
          [
            "Module access",
            (row) =>
              row.role === "Super Admin"
                ? "All modules"
                : row.permissions.length + " assigned",
          ],
          ["Status", (row) => <Status>{row.status}</Status>],
        ]}
      />
      {open && (
        <UserForm
          row={open === "new" ? null : open}
          db={db}
          commit={commit}
          preview={preview}
          close={() => setOpen(null)}
        />
      )}
    </>
  );
}

function downloadBackup(db) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(db, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "unifiedfleet-demo.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Settings({ db, commit, appearance, canReset, resetDemo }) {
  const [reset, setReset] = useState(false);
  const form = useForm(db.settings, (values) => {
    const name = values.name.trim(),
      depot = values.depot.trim(),
      address = values.address.trim();
    if (!name || !depot || !address || !values.date)
      throw new Error(
        "Fill in the workspace name, depot, address and business date.",
      );
    commit(
      { ...db, settings: { ...values, name, depot, address } },
      "Workspace settings saved.",
    );
  });
  return (
    <>
      <PageHead
        title="Settings"
        description="Configure depot details, business date and workspace appearance."
      />
      <div className="command-settings-grid">
        <AppearanceSettings appearance={appearance} />
        <section className="command-card command-settings-card">
          <CardHeading
            title="Depot details"
            subtitle="Business details for this workspace"
          />
          <form
            className="admin-padding admin-settings-form"
            onSubmit={(event) => {
              event.preventDefault();
              form.submit();
            }}
          >
            <div className="admin-field-grid">
              <Field label="Workspace name" {...form.field("name")} />
              <Field label="Depot name" {...form.field("depot")} />
              <Field label="Depot address" {...form.field("address")} />
              <Field
                label="Business date"
                hint="Used for today’s operations and reports."
                type="date"
                {...form.field("date")}
              />
            </div>
            {form.error && (
              <p className="admin-error" role="alert">
                {form.error}
              </p>
            )}
            <Action type="submit" tone="primary">
              Save workspace
            </Action>
          </form>
        </section>
        <MapSettings appearance={appearance} />
        <Shortcuts />
        {canReset && (
          <section className="command-card command-settings-card">
            <CardHeading
              title="Demo data"
              subtitle="Export or restore this workspace"
            />
            <div className="command-settings-body">
              <p className="muted">
                Export the browser’s current records or restore the original
                demo dataset.
              </p>
              <div className="command-settings-action admin-inline-controls">
                <Action icon={Download} onClick={() => downloadBackup(db)}>
                  Export demo data
                </Action>
                <Action tone="danger" onClick={() => setReset(true)}>
                  Reset demo
                </Action>
              </div>
            </div>
          </section>
        )}
      </div>
      {reset && (
        <Modal
          title="Restore the original demo data?"
          description="This replaces the records saved in this browser with the original sample dataset."
          close={() => setReset(false)}
        >
          <Form
            cancel={() => setReset(false)}
            submit={() => {
              resetDemo();
            }}
            verb="Restore demo data"
            danger
          >
            <p className="muted">
              Export your current demo data first if you want a copy.
            </p>
          </Form>
        </Modal>
      )}
    </>
  );
}
