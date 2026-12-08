import PageHeader from "../components/ui/PageHeader";
import TextLink from "../components/ui/TextLink";

function ForbiddenPage() {
  return (
    <>
      <PageHeader
        title="Akses ditolak"
        description="Akun Anda tidak memiliki izin untuk membuka halaman ini."
      />
      <p className="text-sm">
        <TextLink to="/">Kembali ke beranda</TextLink>
      </p>
    </>
  );
}

export default ForbiddenPage;
