"use client";

import { Drawer } from "@/shared/ui/Drawer";
import { Tabs, type TabItem } from "@/shared/ui/Tabs";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  tabs: TabItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  tabsLabel: string;
};

export function DetailModal({
  open,
  onClose,
  title,
  tabs,
  activeTab,
  onTabChange,
  tabsLabel,
}: Props) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title}
      className="w-[46rem] max-w-[95vw]"
    >
      <div className="p-4">
        {tabs.length > 0 && (
          <Tabs
            tabs={tabs}
            activeId={activeTab || tabs[0].id}
            onChange={onTabChange}
            label={tabsLabel}
          />
        )}
      </div>
    </Drawer>
  );
}
