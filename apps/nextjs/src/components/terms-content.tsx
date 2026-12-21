"use client";

import * as React from "react";
import {
  Tabs as TabsRoot,
  TabsContent as TabsContentRoot,
  TabsList as TabsListRoot,
  TabsTrigger as TabsTriggerRoot,
} from "@radix-ui/react-tabs";
import type { Dictionary, Section } from "~/types";

export function TermsContent({
  dict,
  defaultTab = "terms",
}: {
  dict: Dictionary;
  defaultTab?: "terms" | "privacy";
}) {
  const renderSectionItems = (items: string[]) => (
    <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-zinc-300 marker:text-zinc-600">
      {items.map((item: string, i: number) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );

  const renderSection = (section: Section, index: number, prefix = "") => {
    if (!section) return null;
    return (
      <section
        key={`${prefix}-section-${index}`}
        className="border-t border-white/[0.06] pt-6 first:border-t-0 first:pt-0"
      >
        <h2 className="text-lg font-semibold tracking-tight text-white md:text-xl">
          {index + 1}. {section.title}
        </h2>
        {section.content && (
          <p className="mt-3 text-sm leading-relaxed text-zinc-400">{section.content}</p>
        )}
        {section.items && section.items.length > 0 && renderSectionItems(section.items)}
        {section.email && (
          <p className="mt-3 text-sm text-violet-200">{section.email}</p>
        )}
      </section>
    );
  };

  const TERMS_SECTIONS = [
    "nature",
    "roles",
    "no_investment",
    "blockchain",
    "services",
    "payments",
    "liability",
    "ip",
    "termination",
    "law",
    "acceptance",
  ];

  const PRIVACY_SECTIONS = [
    "scope",
    "collection",
    "purpose",
    "legal_basis",
    "sharing",
    "international",
    "retention",
    "rights",
    "security",
    "other_agreements",
    "updates",
    "contact",
  ];

  const privacyTitle = (dict.privacy as { title?: string }).title;
  const [activeTab, setActiveTab] = React.useState<"terms" | "privacy">(defaultTab);

  return (
    <div className="space-y-10">
      <h1 className="text-center text-3xl font-semibold tracking-tight text-white md:text-5xl">
        {activeTab === "privacy" ? privacyTitle || dict.terms.tabPrivacy : dict.terms.title}
      </h1>

      <div className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-6 md:p-10">
        <TabsRoot
          defaultValue={defaultTab}
          onValueChange={(value) => setActiveTab(value === "privacy" ? "privacy" : "terms")}
          className="w-full"
        >
          <TabsListRoot className="mb-8 grid w-full grid-cols-2 gap-1 rounded-xl border border-white/10 bg-black/30 p-1">
            <TabsTriggerRoot
              value="terms"
              className="rounded-lg py-2.5 text-sm font-medium text-zinc-400 outline-none transition data-[state=active]:bg-white/10 data-[state=active]:text-white"
            >
              {dict.terms.tabTerms}
            </TabsTriggerRoot>
            <TabsTriggerRoot
              value="privacy"
              className="rounded-lg py-2.5 text-sm font-medium text-zinc-400 outline-none transition data-[state=active]:bg-white/10 data-[state=active]:text-white"
            >
              {dict.terms.tabPrivacy}
            </TabsTriggerRoot>
          </TabsListRoot>

          <TabsContentRoot value="terms" className="space-y-8 outline-none">
            <p className="text-xs uppercase tracking-[0.18em] text-zinc-500">
              {dict.terms.lastUpdate}
            </p>
            {TERMS_SECTIONS.map((key, index) => {
              const section = dict.terms.sections[key];
              return section ? renderSection(section, index, "terms") : null;
            })}
          </TabsContentRoot>

          <TabsContentRoot value="privacy" className="space-y-8 outline-none">
            {privacyTitle ? (
              <h2 className="text-2xl font-semibold tracking-tight text-white">{privacyTitle}</h2>
            ) : null}
            <p className="text-xs uppercase tracking-[0.18em] text-zinc-500">
              {dict.privacy.lastUpdate}
            </p>
            <p className="text-sm leading-relaxed text-zinc-300">{dict.privacy.introduction}</p>
            {PRIVACY_SECTIONS.map((key, index) => {
              const section = dict.privacy.sections[key];
              return section ? renderSection(section, index, "privacy") : null;
            })}
          </TabsContentRoot>
        </TabsRoot>
      </div>
    </div>
  );
}
