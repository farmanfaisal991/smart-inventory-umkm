import PageHeader from "../components/ui/PageHeader";

function PlaceholderPage({ title }) {
  return (
    <>
      <PageHeader title={title} />
      <p className="rounded-lg border border-stone-200 px-4 py-6 text-sm text-stone-500">
        Halaman ini sedang disiapkan.
      </p>
    </>
  );
}

export default PlaceholderPage;
