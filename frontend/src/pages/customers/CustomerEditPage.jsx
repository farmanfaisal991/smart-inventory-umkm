import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate, useParams } from "react-router";
import { customerDetailKey, fetchCustomer } from "../../api/customers";
import BackLink from "../../components/ui/BackLink";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import CustomerForm from "./CustomerForm";

function CustomerEditPage() {
  const { customerId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const detailUrl = `/customers/${customerId}`;
  const listUrl = location.state?.from ?? "/customers";

  const customerQuery = useQuery({
    queryKey: customerDetailKey(customerId),
    queryFn: ({ signal }) => fetchCustomer(customerId, signal),
  });

  // 404: pelanggan tidak ada, milik toko lain, atau sudah diarsipkan.
  const notFound = customerQuery.error?.response?.status === 404;
  const customer = customerQuery.data;

  function handleSaved(savedCustomer, message) {
    navigate(`/customers/${savedCustomer.id}`, {
      replace: true,
      state: { from: listUrl, notice: message },
    });
  }

  return (
    <>
      <BackLink to={detailUrl} state={{ from: listUrl }} replace>
        Detail pelanggan
      </BackLink>
      <PageHeader title="Ubah pelanggan" description={customer?.name} />

      {customerQuery.isPending && <LoadingState label="Memuat pelanggan..." />}

      {notFound && (
        <EmptyState>Pelanggan tidak ditemukan atau sudah diarsipkan.</EmptyState>
      )}

      {customerQuery.isError && !notFound && (
        <ErrorState
          error={customerQuery.error}
          retrying={customerQuery.isFetching}
          onRetry={() => customerQuery.refetch()}
        />
      )}

      {customerQuery.isSuccess && (
        <CustomerForm
          key={customer.id}
          customer={customer}
          onCancel={() =>
            navigate(detailUrl, { replace: true, state: { from: listUrl } })
          }
          onSaved={handleSaved}
        />
      )}
    </>
  );
}

export default CustomerEditPage;
