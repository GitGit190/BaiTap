"use client";
import { useConfigurationEditor, newId } from "./ConfigurationProvider";
import { formDefaults } from "@colen/shared";
import { Choice } from "@/components/ui/Controls";
import { ConfiguredFields } from "./ConfiguredFields";
import { TypeSelector } from "./TypeSelector";
import { ConfigurationImpactAlert } from "./ConfigurationImpactAlert";

export function FormPanel() {
  const {
    t,
    config,
    type,
    updateType,
    place,
    preview,
    setPreview,
    previewValues,
    setPreviewValues,
  } = useConfigurationEditor();
  return (
    <div className="stack">
      <TypeSelector />
      <ConfigurationImpactAlert target={{ kind: "type", id: type.id }} />
      <div className="toolbar">
        {config.fields.map((f) => (
          <span
            className="secondary"
            key={f.id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData("text/plain", f.id)}
          >
            {f.name}
          </span>
        ))}
      </div>
      {type.form.map((group, gi) => (
        <div className="panel stack" key={group.id}>
          <div
            className="panel stack"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData("text/plain");
              if (config.fields.some((f) => f.id === id))
                place(id, group.id, -1);
            }}
          >
            {t("addRow")}
          </div>
          <input
            aria-label={t("name")}
            value={group.name}
            onChange={(e) => {
              const next = structuredClone(type);
              next.form[gi].name = e.target.value;
              updateType(next);
            }}
          />
          {group.rows.map((row, ri) => (
            <div
              className="toolbar panel"
              key={ri}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/plain");
                if (config.fields.some((f) => f.id === id))
                  place(id, group.id, ri);
              }}
            >
              {row.map((id) => (
                <span
                  className="secondary"
                  key={id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", id)}
                >
                  {config.fields.find((f) => f.id === id)?.name}
                  <button
                    aria-label={t("remove")}
                    onClick={() => {
                      const next = structuredClone(type);
                      next.form[gi].rows[ri] = row.filter((f) => f !== id);
                      next.form[gi].rows = next.form[gi].rows.filter(
                        (r) => r.length,
                      );
                      updateType(next);
                    }}
                  >
                    Ã—
                  </button>
                </span>
              ))}
            </div>
          ))}
          <Choice
            label={t("addRow")}
            value="__none"
            options={[
              { value: "__none", label: t("placeField") },
              ...config.fields.map((f) => ({
                value: f.id,
                label: f.name,
              })),
            ]}
            onChange={(id) => {
              if (id !== "__none") place(id, group.id, -1);
            }}
          />
          <Choice
            label={t("addColumn")}
            value="__none"
            options={[
              { value: "__none", label: t("placeField") },
              ...config.fields.map((f) => ({
                value: f.id,
                label: f.name,
              })),
            ]}
            onChange={(id) => {
              if (id !== "__none")
                place(id, group.id, group.rows.length ? 0 : -1);
            }}
          />
          <div className="toolbar">
            <button
              className="secondary"
              disabled={gi === 0}
              onClick={() => {
                const next = structuredClone(type);
                [next.form[gi - 1], next.form[gi]] = [
                  next.form[gi],
                  next.form[gi - 1],
                ];
                updateType(next);
              }}
            >
              {t("moveUp")}
            </button>
            <button
              className="secondary"
              onClick={() => {
                const next = structuredClone(type);
                next.form.splice(gi, 1);
                updateType(next);
              }}
            >
              {t("remove")}
            </button>
          </div>
        </div>
      ))}
      <button
        className="secondary"
        onClick={() =>
          updateType({
            ...type,
            form: [...type.form, { id: newId(), name: t("form"), rows: [] }],
          })
        }
      >
        {t("addGroup")}
      </button>
      <button
        className="secondary"
        onClick={() => {
          setPreview(!preview);
          setPreviewValues(formDefaults(config, type));
        }}
      >
        {t("preview")}
      </button>
      {preview && (
        <ConfiguredFields
          config={config}
          type={type}
          values={previewValues}
          people={[]}
          onChange={(id, value) =>
            setPreviewValues((v) => ({ ...v, [id]: value }))
          }
        />
      )}
    </div>
  );
}
