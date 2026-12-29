import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate, useParams } from "react-router";
import { fetchOpname, opnameDetailKey } from "../../api/opname";
import BackLink from "../../components/ui/BackLink";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import OpnameForm from "./OpnameForm";

/**
 * Halaman ubah opname (/opname/:opnameId/edit). Hanya draft yang menampilkan form;
 * opname yang sudah disesuaikan hanya menampilkan keterangan.
 */
function OpnameEditPage() {
  const { opnameId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const detailUrl = `/opname/${opnameId}`;
  // Daftar opname asal (beserta filternya), diteruskan kembali ke halaman detail.
  const listUrl = location.state?.from ?? "/opname";

  const opnameQuery = useQuery({
    queryKey: opnameDetailKey(opnameId),
    queryFn: ({ signal }) => fetchOpname(opnameId, signal),
  });

  // 404: opname tidak ada atau milik toko lain.
  const notFound = opnameQuery.error?.response?.status === 404;
  const opname = opnameQuery.data;

  function handleSaved(savedOpname, message) {
    navigate(`/opname/${savedOpname.id}`, {
      replace: true,
      state: { from: listUrl, notice: message },
    });
  }

  function handleCancel() {
    navigate(detailUrl, { replace: true, state: { from: listUrl } });
  }

  return (
    <>
      <BackLink to={detailUrl} state={{ from: listUrl }} replace>
        Detail opname
      </BackLink>
      <PageHeader title="Ubah opname" description={opname?.opname_number} />

      {opnameQuery.isPending && <LoadingState label="Memuat opname..." />}

      {notFound && <EmptyState>Opname tidak ditemukan.</EmptyState>}

      {opnameQuery.isError && !notFound && (
        <ErrorState
          error={opnameQuery.error}
          retrying={opnameQuery.isFetching}
          onRetry={() => opnameQuery.refetch()}
        />
      )}

      {opname && opname.status.value !== "draft" && (
        <EmptyState>
          Opname ini sudah disesuaikan sehingga tidak dapat diubah.
        </EmptyState>
      )}

      {/* key: form dibuat ulang jika berpindah ke opname lain */}
      {opname?.status.value === "draft" && (
        <OpnameForm
          key={opname.id}
          opname={opname}
          onCancel={handleCancel}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}

export default OpnameEditPage;
