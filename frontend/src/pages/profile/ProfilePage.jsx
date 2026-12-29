import PageHeader from "../../components/ui/PageHeader";
import useAuth from "../../hooks/useAuth";
import PasswordForm from "./PasswordForm";
import ProfileForm from "./ProfileForm";

// Halaman Profil Saya (/profile), untuk semua pengguna yang login.
function ProfilePage() {
  const { role, business } = useAuth();

  return (
    <>
      <PageHeader
        title="Profil Saya"
        description={`${role.label} · ${business.name}`}
      />

      <div className="max-w-2xl space-y-4">
        <ProfileForm />
        <PasswordForm />
      </div>
    </>
  );
}

export default ProfilePage;
