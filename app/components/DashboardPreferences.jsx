import { useId } from "react";
import { Compass } from "lucide-react";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { themes } from "../demo";
import { Dropdown } from "./AdminUI";
import { ReplayIntroButton } from "./CommandShell";
import { CardHeading } from "./OverviewCards";

function Setting({ label, description, children }) {
  return (
    <div className="command-setting">
      <div>
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </div>
      {children}
    </div>
  );
}

export function OrbitSwitch({ appearance }) {
  return (
    <Switch
      className="command-control command-orbit"
      aria-label="Auto-orbit"
      checked={appearance.preferences.orbit}
      onCheckedChange={(value) => appearance.setPreference("orbit", value)}
    >
      <Compass size={15} aria-hidden="true" />
      <span>Auto-orbit</span>
      <span className="command-switch">
        <SwitchThumb />
      </span>
    </Switch>
  );
}

function SettingToggle({ label, description, checked, onChange }) {
  const id = useId();
  return (
    <div className="command-setting">
      <div>
        <label htmlFor={id}>{label}</label>
        {description && <small id={id + "-help"}>{description}</small>}
      </div>
      <Switch
        id={id}
        aria-describedby={description ? id + "-help" : undefined}
        className="command-switch"
        checked={checked}
        onCheckedChange={onChange}
      >
        <SwitchThumb />
      </Switch>
    </div>
  );
}

export function AppearanceSettings({ appearance }) {
  const { theme, applyTheme, preferences, setPreference } = appearance;
  return (
    <section className="command-card command-settings-card">
      <CardHeading
        title="Appearance"
        subtitle="How UnifiedFleet looks and moves"
      />
      <div className="command-settings-body">
        <Setting
          label="Theme"
          description="Choose a theme for both workspaces."
        >
          <Dropdown
            label="Color theme"
            options={Object.entries(themes).map(([value, label]) => ({
              value,
              label,
            }))}
            value={theme}
            onChange={applyTheme}
          />
        </Setting>
        <Setting
          label="Motion"
          description="Reduced motion turns off page entrances, the intro and map orbit."
        >
          <Dropdown
            label="Motion"
            options={[
              { label: "Full", value: "full" },
              { label: "Reduced", value: "reduced" },
            ]}
            value={preferences.motion}
            onChange={(value) => setPreference("motion", value)}
          />
        </Setting>
        <SettingToggle
          label="Intro on launch"
          description="The logo draws itself and flies into the rail."
          checked={preferences.intro}
          onChange={(value) => setPreference("intro", value)}
        />
        {preferences.motion === "full" && (
          <div className="command-settings-action">
            <ReplayIntroButton />
          </div>
        )}
      </div>
    </section>
  );
}

export function MapSettings({ appearance }) {
  const { preferences, setPreference } = appearance;
  return (
    <section className="command-card command-settings-card">
      <CardHeading title="Map" subtitle="What the route map shows" />
      <div className="command-settings-body">
        <SettingToggle
          label="Buildings"
          description="Show the city blocks and their 3D buildings."
          checked={preferences.buildings}
          onChange={(value) => setPreference("buildings", value)}
        />
        <SettingToggle
          label="Routes"
          description="Show the route paths around each van."
          checked={preferences.routes}
          onChange={(value) => setPreference("routes", value)}
        />
        <SettingToggle
          label="District names"
          checked={preferences.labels}
          onChange={(value) => setPreference("labels", value)}
        />
        <SettingToggle
          label="Slow orbit"
          description="Turn the map slowly while it’s idle."
          checked={preferences.orbit}
          onChange={(value) => setPreference("orbit", value)}
        />
      </div>
    </section>
  );
}

export function Shortcuts() {
  const keys = [
    ["Search and commands", "Ctrl / ⌘ + K"],
    ["Close a panel", "Esc"],
    ["Move through results", "↑ / ↓"],
    ["Zoom the map", "Ctrl + scroll"],
    ["Pan the map", "Shift + drag"],
  ];
  return (
    <section className="command-card command-settings-card">
      <CardHeading title="Shortcuts" subtitle="Work faster with the keyboard" />
      <ul className="command-settings-body command-shortcuts">
        {keys.map(([label, key]) => (
          <li key={label}>
            <span>{label}</span>
            <kbd className="command-key">{key}</kbd>
          </li>
        ))}
      </ul>
    </section>
  );
}
