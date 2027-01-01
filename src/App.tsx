import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Star,
  UserCog,
  Users,
  ClipboardCheck,
  Dumbbell,
  Utensils,
  Settings,
  TrendingUp,
  User,
  Award,
  Flame,
  Footprints,
  Droplets,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LoginPage } from './components/LoginPage';
import { AppShell, type NavItem } from './components/AppShell';
import { LoadingState } from './components/ui';

import { HeadCoachDashboard } from './views/HeadCoachDashboard';
import { OwnerReviewsView } from './views/OwnerReviewsView';
import { CoachesView } from './views/CoachesView';
import { ClientsView } from './views/ClientsView';
import { WorkoutsView } from './views/WorkoutsView';
import { DietsView } from './views/DietsView';
import { AssessmentsView } from './views/AssessmentsView';
import { ProgressView } from './views/ProgressView';
import { SettingsView } from './views/SettingsView';
import { CoachDashboard, CoachProfileView } from './views/CoachDashboard';
import {
  ClientDashboard,
  DailyTrackerView,
  ClientProfileView,
  ClientMyCoachView,
} from './views/ClientDashboard';

const HEAD_COACH_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'reviews', label: 'Owner Reviews', icon: <Star className="w-4 h-4" /> },
  { id: 'coaches', label: 'Coaches', icon: <UserCog className="w-4 h-4" /> },
  { id: 'clients', label: 'Clients', icon: <Users className="w-4 h-4" /> },
  { id: 'assessments', label: 'Assessments', icon: <ClipboardCheck className="w-4 h-4" /> },
  { id: 'workouts', label: 'Workout Management', icon: <Dumbbell className="w-4 h-4" /> },
  { id: 'diets', label: 'Diet Management', icon: <Utensils className="w-4 h-4" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
];

const COACH_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'clients', label: 'My Clients', icon: <Users className="w-4 h-4" /> },
  { id: 'assessments', label: 'Assessments', icon: <ClipboardCheck className="w-4 h-4" /> },
  { id: 'workouts', label: 'Workout Plans', icon: <Dumbbell className="w-4 h-4" /> },
  { id: 'diets', label: 'Diet Plans', icon: <Utensils className="w-4 h-4" /> },
  { id: 'progress', label: 'Progress Tracking', icon: <TrendingUp className="w-4 h-4" /> },
  { id: 'profile', label: 'Profile', icon: <User className="w-4 h-4" /> },
];

const CLIENT_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'profile', label: 'My Profile', icon: <User className="w-4 h-4" /> },
  { id: 'coach', label: 'My Coach', icon: <Award className="w-4 h-4" /> },
  { id: 'workout', label: 'My Workout Plan', icon: <Dumbbell className="w-4 h-4" /> },
  { id: 'diet', label: 'My Diet Plan', icon: <Utensils className="w-4 h-4" /> },
  { id: 'assessments', label: 'Fitness Assessment', icon: <ClipboardCheck className="w-4 h-4" /> },
  { id: 'progress', label: 'Progress Tracking', icon: <TrendingUp className="w-4 h-4" /> },
  { id: 'calories', label: 'Calories Tracking', icon: <Flame className="w-4 h-4" /> },
  { id: 'steps', label: 'Steps Tracking', icon: <Footprints className="w-4 h-4" /> },
  { id: 'water', label: 'Water Tracking', icon: <Droplets className="w-4 h-4" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
];

const WorkspaceRouter: React.FC = () => {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    setActiveTab('dashboard');
  }, [user?.id, user?.role]);

  if (loading) {
    return (
      <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
        <LoadingState label="Initializing FitTrack workspace..." />
      </div>
    );
  }

  if (!user) return <LoginPage />;

  if (user.role === 'HEAD_COACH') {
    const content = (() => {
      switch (activeTab) {
        case 'reviews':
          return <OwnerReviewsView />;
        case 'coaches':
          return <CoachesView />;
        case 'clients':
          return <ClientsView />;
        case 'assessments':
          return <AssessmentsView />;
        case 'workouts':
          return <WorkoutsView />;
        case 'diets':
          return <DietsView />;
        case 'settings':
          return <SettingsView />;
        default:
          return <HeadCoachDashboard onNavigate={setActiveTab} />;
      }
    })();
    return (
      <AppShell navItems={HEAD_COACH_NAV} activeTab={activeTab} onSelectTab={setActiveTab}>
        {content}
      </AppShell>
    );
  }

  if (user.role === 'COACH') {
    const content = (() => {
      switch (activeTab) {
        case 'clients':
          return <ClientsView />;
        case 'assessments':
          return <AssessmentsView />;
        case 'workouts':
          return <WorkoutsView />;
        case 'diets':
          return <DietsView />;
        case 'progress':
          return <ProgressView />;
        case 'profile':
          return <CoachProfileView />;
        default:
          return <CoachDashboard onNavigate={setActiveTab} />;
      }
    })();
    return (
      <AppShell navItems={COACH_NAV} activeTab={activeTab} onSelectTab={setActiveTab}>
        {content}
      </AppShell>
    );
  }

  // CLIENT Workspace
  const content = (() => {
    switch (activeTab) {
      case 'profile':
        return <ClientProfileView />;
      case 'coach':
        return <ClientMyCoachView />;
      case 'workout':
        return <WorkoutsView />;
      case 'diet':
        return <DietsView />;
      case 'assessments':
        return <AssessmentsView />;
      case 'progress':
        return <ProgressView />;
      case 'calories':
        return <DailyTrackerView mode="calories" />;
      case 'steps':
        return <DailyTrackerView mode="steps" />;
      case 'water':
        return <DailyTrackerView mode="water" />;
      case 'settings':
        return <SettingsView />;
      default:
        return <ClientDashboard onNavigate={setActiveTab} />;
    }
  })();

  return (
    <AppShell navItems={CLIENT_NAV} activeTab={activeTab} onSelectTab={setActiveTab}>
      {content}
    </AppShell>
  );
};

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <WorkspaceRouter />
      </AuthProvider>
    </ToastProvider>
  );
}
