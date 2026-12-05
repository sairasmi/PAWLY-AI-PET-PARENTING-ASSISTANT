import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { LandingPage } from '@/features/dashboard/LandingPage';
import { Dashboard } from '@/features/dashboard/Dashboard';
import { PlaceholderPage } from '@/features/dashboard/PlaceholderPage';
import { MyPetsPage } from '@/features/pets/MyPetsPage';
import { PetFormPage } from '@/features/pets/PetFormPage';
import { PetProfilePage } from '@/features/pets/PetProfilePage';
import { AuthGuard, RedirectIfAuthenticated } from '@/features/auth/AuthGuard';
import { LoginPage } from '@/features/auth/LoginPage';
import { SignupPage } from '@/features/auth/SignupPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';
import { AppShell } from '@/components/layout/AppShell';
import { CareRoutinesPage } from '@/features/care/pages/CareRoutinesPage';
import { CareHistoryPage } from '@/features/care/pages/CareHistoryPage';
import { HealthOverviewPage } from '@/features/health/pages/HealthOverviewPage';
import { HealthHistoryPage } from '@/features/health/pages/HealthHistoryPage';
import { VaccinationDetailPage } from '@/features/health/pages/VaccinationDetailPage';
import { VaccinationFormPage } from '@/features/health/pages/VaccinationFormPage';
import { GroomingOverviewPage } from '@/features/grooming/pages/GroomingOverviewPage';
import { GroomingHistoryPage } from '@/features/grooming/pages/GroomingHistoryPage';
import { GroomingFormPage } from '@/features/grooming/pages/GroomingFormPage';
import { GroomingDetailPage } from '@/features/grooming/pages/GroomingDetailPage';
import { AppointmentsPage } from '@/features/appointments/pages/AppointmentsPage';
import { AppointmentFormPage } from '@/features/appointments/pages/AppointmentFormPage';
import { AppointmentDetailPage } from '@/features/appointments/pages/AppointmentDetailPage';

function AppShellRoute() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

export function AppRouter() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<LandingPage />} />

      {/* Auth screens: signed-in users are sent to the dashboard instead */}
      <Route element={<RedirectIfAuthenticated />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      {/* Protected application shell */}
      <Route element={<AuthGuard />}>
        <Route path="/app/dashboard" element={<Dashboard />} />
        <Route element={<AppShellRoute />}>
          <Route path="/app/pets" element={<MyPetsPage />} />
          <Route path="/app/pets/new" element={<PetFormPage />} />
          <Route path="/app/pets/:petId" element={<PetProfilePage />} />
          <Route path="/app/pets/:petId/edit" element={<PetFormPage />} />
          <Route path="/app/care" element={<CareRoutinesPage />} />
          <Route path="/app/care/history" element={<CareHistoryPage />} />
          <Route path="/app/health" element={<HealthOverviewPage />} />
          <Route path="/app/health/:petId/history" element={<HealthHistoryPage />} />
          <Route path="/app/health/:petId/vaccinations/new" element={<VaccinationFormPage />} />
          <Route path="/app/health/vaccinations/:vaccinationId" element={<VaccinationDetailPage />} />
          <Route path="/app/health/vaccinations/:vaccinationId/edit" element={<VaccinationFormPage />} />
          <Route path="/app/grooming" element={<GroomingOverviewPage />} />
          <Route path="/app/grooming/new" element={<GroomingFormPage />} />
          <Route path="/app/grooming/pets/:petId/history" element={<GroomingHistoryPage />} />
          <Route path="/app/grooming/:groomingId" element={<GroomingDetailPage />} />
          <Route path="/app/grooming/:groomingId/edit" element={<GroomingFormPage />} />
          <Route path="/app/appointments" element={<AppointmentsPage />} />
          <Route path="/app/appointments/new" element={<AppointmentFormPage />} />
          <Route path="/app/appointments/:appointmentId" element={<AppointmentDetailPage />} />
          <Route path="/app/appointments/:appointmentId/edit" element={<AppointmentFormPage />} />
        </Route>
        <Route
          path="/app/planner"
          element={
            <PlaceholderPage
              title="AI Care Planner"
              description="AI-generated care routines arrive in Phase 8."
            />
          }
        />
        <Route
          path="/app/settings"
          element={
            <PlaceholderPage
              title="Settings"
              description="Profile settings arrive in Phase 9."
            />
          }
        />
      </Route>

      <Route path="/dashboard" element={<Navigate to="/app/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
