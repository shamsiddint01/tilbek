import { Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '../../components/layout/AppLayout'
import { turnPages } from './page-turn'
import { RouteLoading } from './RouteLoading'
import {
  AchievementsPage,
  DashboardPage,
  DictionaryPage,
  GamesPage,
  HelpPage,
  LearnPage,
  LettersGame,
  LevelTestPage,
  ListeningGame,
  LoginPage,
  NinjaGamePage,
  PairsGame,
  PracticePage,
  ProfilePage,
  ProgressPage,
  ReviewPage,
  SearchGame,
  TranslatorPage,
  VocabularyPage,
  WelcomePage,
} from './RoutePages'

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <Suspense fallback={<RouteLoading />}>
        <LoginPage />
      </Suspense>
    ),
  },
  {
    path: '/register',
    element: <Navigate replace to="/login" />,
  },
  {
    path: '/',
    element: (
      <Suspense fallback={<RouteLoading />}>
        <WelcomePage />
      </Suspense>
    ),
  },
  {
    path: '/',
    element: (
      <Suspense fallback={<RouteLoading />}>
        <AppLayout />
      </Suspense>
    ),
    children: [
      {
        path: 'dashboard',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <DashboardPage />
          </Suspense>
        ),
      },
      {
        path: 'translator',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <TranslatorPage />
          </Suspense>
        ),
      },
      {
        path: 'learn',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <LearnPage />
          </Suspense>
        ),
      },
      {
        path: 'level-test',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <LevelTestPage />
          </Suspense>
        ),
      },
      {
        path: 'silk',
        element: <Navigate to="/dashboard" replace />,
      },
      {
        path: 'dictionary',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <DictionaryPage />
          </Suspense>
        ),
      },
      {
        path: 'vocabulary',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <VocabularyPage />
          </Suspense>
        ),
      },
      {
        path: 'favorites',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <VocabularyPage />
          </Suspense>
        ),
      },
      {
        path: 'progress',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <ProgressPage />
          </Suspense>
        ),
      },
      {
        path: 'statistics',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <ProgressPage />
          </Suspense>
        ),
      },
      {
        path: 'achievements',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <AchievementsPage />
          </Suspense>
        ),
      },
      {
        path: 'trainer',
        element: <Navigate to="/games" replace />,
      },
      {
        path: 'practice',
        element: <Navigate to="/practice/speaking" replace />,
      },
      {
        path: 'practice/speaking',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <PracticePage skill="speaking" />
          </Suspense>
        ),
      },
      {
        path: 'practice/listening',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <PracticePage skill="listening" />
          </Suspense>
        ),
      },
      {
        path: 'games',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <GamesPage />
          </Suspense>
        ),
      },
      {
        path: 'games/pairs',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <PairsGame />
          </Suspense>
        ),
      },
      {
        path: 'games/letters',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <LettersGame />
          </Suspense>
        ),
      },
      {
        path: 'games/search',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <SearchGame />
          </Suspense>
        ),
      },
      {
        path: 'games/listening',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <ListeningGame />
          </Suspense>
        ),
      },
      {
        path: 'games/stars',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <NinjaGamePage />
          </Suspense>
        ),
      },
      {
        path: 'games/friends',
        element: <Navigate to="/games" replace />,
      },
      {
        path: 'games/ninja',
        element: <Navigate to="/games/stars" replace />,
      },
      {
        path: 'game',
        element: <Navigate to="/games/stars" replace />,
      },
      {
        path: 'reviews',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <ReviewPage />
          </Suspense>
        ),
      },
      {
        path: 'activity',
        element: <Navigate to="/statistics" replace />,
      },
      {
        path: 'profile',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <ProfilePage />
          </Suspense>
        ),
      },
      {
        path: 'help',
        element: (
          <Suspense fallback={<RouteLoading />}>
            <HelpPage />
          </Suspense>
        ),
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/dashboard" replace />,
  },
])

turnPages(router)
