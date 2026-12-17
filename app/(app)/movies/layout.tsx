import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { TabLinks } from "@/components/ui/tabs";

export default function MoviesLayout({ children }: LayoutProps<"/movies">) {
  return (
    <PageContainer wide>
      <PageHeader title="Films">
        <TabLinks
          items={[
            { href: "/movies", label: "Nos films", exact: true },
            { href: "/movies/explore", label: "Explorer" },
            { href: "/movies/journal", label: "Journal" },
            { href: "/movies/lists", label: "Listes" },
          ]}
        />
      </PageHeader>
      {children}
    </PageContainer>
  );
}
