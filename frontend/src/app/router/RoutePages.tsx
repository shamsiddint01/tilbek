import { lazy } from 'react'

export const DashboardPage = lazy(() =>
  import('../../features/dashboard/DashboardPage').then((module) => ({
    default: module.DashboardPage,
  })),
)

export const AdministrationPage = lazy(() =>
  import('../../features/admin/AdministrationPage').then((module) => ({
    default: module.AdministrationPage,
  })),
)

export const ActivityPage = lazy(() =>
  import('../../features/learning/LearningToolsPages').then((module) => ({
    default: module.ActivityPage,
  })),
)

export const ReviewPlannerPage = lazy(() =>
  import('../../features/learning/LearningToolsPages').then((module) => ({
    default: module.ReviewPlannerPage,
  })),
)

export const TrainerPage = lazy(() =>
  import('../../features/trainer/TrainerPage').then((module) => ({
    default: module.TrainerPage,
  })),
)

export const NinjaGamePage = lazy(() =>
  import('../../features/game/NinjaGamePage').then((module) => ({
    default: module.NinjaGamePage,
  })),
)

export const HelpPage = lazy(() =>
  import('../../features/help/HelpPage').then((module) => ({
    default: module.HelpPage,
  })),
)

export const LoginPage = lazy(() =>
  import('../../features/auth/LoginPage').then((module) => ({
    default: module.LoginPage,
  })),
)

export const DictionaryPage = lazy(() =>
  import('../../features/dictionary/DictionaryPage').then((module) => ({
    default: module.DictionaryPage,
  })),
)

export const TranslatorPage = lazy(() =>
  import('../../features/translator/TranslatorPage').then((module) => ({
    default: module.TranslatorPage,
  })),
)

export const VocabularyPage = lazy(() =>
  import('../../features/vocabulary/VocabularyPage').then((module) => ({
    default: module.VocabularyPage,
  })),
)

export const ProgressPage = lazy(() =>
  import('../../features/progress/ProgressPage').then((module) => ({
    default: module.ProgressPage,
  })),
)

export const RegisterPage = lazy(() =>
  import('../../features/auth/RegisterPage').then((module) => ({
    default: module.RegisterPage,
  })),
)
