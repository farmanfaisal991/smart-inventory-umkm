import PageHeader from "../components/ui/PageHeader";
import useAuth from "../hooks/useAuth";

function DashboardPage() {
  const { user, business, role } = useAuth();
  
  return (
    <PageHeader
      title={`Halo, ${user.name}`}
      description={`Masuk sebagai ${role.label} di ${business.name}.`}
    />
  );
}

export default DashboardPage;
