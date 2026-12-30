import { lazy } from 'react'

export const DashboardPage = lazy(() =>
  import('../../features/dashboard/DashboardPage').then((module) => ({
    default: module.DashboardPage,
  })),
)


export const ReviewPage = lazy(() =>
  import('../../features/reviews/ReviewPage').then((module) => ({
    default: module.ReviewPage,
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

export const AchievementsPage = lazy(() =>
  import('../../features/progress/AchievementsPage').then((module) => ({
    default: module.AchievementsPage,
  })),
)

export const ProgressPage = lazy(() =>
  import('../../features/progress/ProgressPage').then((module) => ({
    default: module.ProgressPage,
  })),
)

export const ProfilePage = lazy(() =>
  import('../../features/profile/ProfilePage').then((module) => ({
    default: module.ProfilePage,
  })),
)

export const WelcomePage = lazy(() =>
  import('../../features/welcome/WelcomePage').then((module) => ({
    default: module.WelcomePage,
  })),
)

export const LearnPage = lazy(() =>
  import('../../features/dashboard/FirstWords').then((module) => ({
    default: module.FirstWords,
  })),
)

export const GamesPage = lazy(() =>
  import('../../features/games/GamesPage').then((module) => ({
    default: module.GamesPage,
  })),
)

export const PairsGame = lazy(() =>
  import('../../features/games/PairsGame').then((module) => ({
    default: module.PairsGame,
  })),
)

export const LettersGame = lazy(() =>
  import('../../features/games/LettersGame').then((module) => ({
    default: module.LettersGame,
  })),
)

export const ListeningGame = lazy(() =>
  import('../../features/games/ListeningGame').then((module) => ({
    default: module.ListeningGame,
  })),
)

export const LevelTestPage = lazy(() =>
  import('../../features/level-test/LevelTestPage').then((module) => ({
    default: module.LevelTestPage,
  })),
)

export const SearchGame = lazy(() =>
  import('../../features/games/SearchGame').then((module) => ({
    default: module.SearchGame,
  })),
)

export const PracticePage = lazy(() =>
  import('../../features/practice/PracticePage').then((module) => ({
    default: module.PracticePage,
  })),
)
