import { SUPPORTED_SITES, isSiteEnabled } from "../content/sites";
import type { CoachSettings } from "../lib/storage";
import { ScreenHeading, Toggle } from "../ui";

export default function SiteSettings({
  settings,
  onChange,
}: {
  settings: CoachSettings;
  onChange: (settings: CoachSettings) => void;
}) {
  function toggleSite(siteId: string, enabled: boolean) {
    onChange({
      ...settings,
      sites: {
        ...settings.sites,
        [siteId]: enabled,
      },
    });
  }

  return (
    <section className="screen">
      <ScreenHeading title="Supported sites">
        Choose which AI chat sites show Prompt Coach.
      </ScreenHeading>
      <div className="preference-groups">
        {SUPPORTED_SITES.map((site) => (
          <div className="preference-group" key={site.id}>
            <Toggle
              label={site.name}
              description={site.domainLabel}
              checked={isSiteEnabled(settings, site.id)}
              onChange={(enabled) => toggleSite(site.id, enabled)}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
