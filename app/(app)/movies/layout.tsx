import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { TabLinks } from "@/components/ui/tabs";

export default function MoviesLayout({ children }: LayoutProps<"/movies">) {
  return (
    <PageContainer wide>
      <PageHeader title="Films" description="Explorez tous les films, tenez votre journal, notez et faites vos listes.">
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
