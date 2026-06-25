import navigationItems from "./navigation.json";

export type NavigationItem = {
  href: string;
  label: string;
  title: string;
  description: string;
};

export const appNavigation = navigationItems satisfies NavigationItem[];

export function getNavigationItem(href: string) {
  const item = appNavigation.find((navigationItem) => navigationItem.href === href);

  if (!item) {
    throw new Error(`Unknown app route: ${href}`);
  }

  return item;
}
