import { useQuery } from "@tanstack/react-query";
import { BUSINESS_QUERY_KEY, fetchBusiness } from "../../api/business";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import BusinessForm from "./BusinessForm";
import BusinessLogoCard from "./BusinessLogoCard";

// Halaman Pengaturan Toko (/settings), khusus pemilik toko.
function SettingsPage() {
  const businessQuery = useQuery({
    queryKey: BUSINESS_QUERY_KEY,
    queryFn: ({ signal }) => fetchBusiness(signal),
  });

  return (
    <>
      <PageHeader
        title="Pengaturan Toko"
        description="Profil toko dan pengaturan yang berlaku untuk semua pengguna."
      />

      {businessQuery.isPending && <LoadingState label="Memuat pengaturan..." />}

      {businessQuery.isError && (
        <ErrorState
          error={businessQuery.error}
          retrying={businessQuery.isFetching}
          onRetry={() => businessQuery.refetch()}
        />
      )}

      {businessQuery.isSuccess && (
        <div className="grid max-w-5xl gap-4 lg:grid-cols-3">
          {/* key: isian tidak tertimpa saat data dimuat ulang di latar belakang */}
          <div className="lg:col-span-2">
            <BusinessForm
              key={businessQuery.data.id}
              business={businessQuery.data}
            />
          </div>
          <BusinessLogoCard business={businessQuery.data} />
        </div>
      )}
    </>
  );
}

export default SettingsPage;
