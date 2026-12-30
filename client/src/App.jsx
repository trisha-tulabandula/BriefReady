import { useState } from 'react';
import HomePage from './pages/HomePage.jsx';
import RequestInputPage from './pages/RequestInputPage.jsx';
import AnalysisTransitionScreen from './components/AnalysisTransitionScreen.jsx';
import AnalysisWorkspacePage from './pages/AnalysisWorkspacePage.jsx';
import { analyzeClientRequest } from './services/api.js';
import { normalizeApiAnalysis } from './utils/normalizeAnalysis.js';
import {
  createOfflineFallbackAnalysis,
  SAMPLE_CLIENT_REQUEST,
} from './data/mockAnalysis.js';

// Root component managing view navigation across:
// 'home' -> 'input' -> 'analyzing' (honest transition) -> 'workspace'
export default function App() {
  const [currentView, setCurrentView] = useState('home');
  const [draftRequest, setDraftRequest] = useState('');
  const [lastSubmittedRequest, setLastSubmittedRequest] = useState('');
  const [analysisResult, setAnalysisResult] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [apiError, setApiError] = useState('');

  function navigateTo(view) {
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleStartAnalyse() {
    setApiError('');
    setIsCompleting(false);
    navigateTo('input');
  }

  async function handleSubmitValidRequest(trimmedRequest) {
    if (isSubmitting) return;
    setDraftRequest(trimmedRequest);
    setLastSubmittedRequest(trimmedRequest);
    setApiError('');
    setIsCompleting(false);
    setAnalysisResult(null);
    setIsSubmitting(true);
    navigateTo('analyzing');

    try {
      const apiData = await analyzeClientRequest(trimmedRequest);
      const normalized = normalizeApiAnalysis(apiData);
      setAnalysisResult(normalized);
      setIsCompleting(true);

      // Brief honest settle so users see the confirmed completion state before entering results.
      window.setTimeout(() => {
        setIsSubmitting(false);
        setIsCompleting(false);
        navigateTo('workspace');
      }, 450);
    } catch (error) {
      setIsSubmitting(false);
      setIsCompleting(false);
      setApiError(error.message || 'Analysis failed. Please retry.');
    }
  }

  function handleRetry() {
    const textToRetry = (lastSubmittedRequest || draftRequest).trim();
    if (!textToRetry) return;
    handleSubmitValidRequest(textToRetry);
  }

  function handleUseOfflineFallback() {
    const text = draftRequest.trim() || lastSubmittedRequest.trim() || SAMPLE_CLIENT_REQUEST;
    setDraftRequest(text);
    setApiError('');
    setIsSubmitting(false);
    setIsCompleting(false);
    setAnalysisResult(normalizeApiAnalysis(createOfflineFallbackAnalysis(text)));
    navigateTo('workspace');
  }

  function handleLoadSamplePreview() {
    setDraftRequest(SAMPLE_CLIENT_REQUEST);
    setApiError('');
    setAnalysisResult(
      normalizeApiAnalysis(createOfflineFallbackAnalysis(SAMPLE_CLIENT_REQUEST))
    );
  }

  function handleEditRequest() {
    setApiError('');
    setIsCompleting(false);
    navigateTo('input');
  }

  function handleNewRequest() {
    setDraftRequest('');
    setLastSubmittedRequest('');
    setAnalysisResult(null);
    setApiError('');
    setIsCompleting(false);
    navigateTo('input');
  }

  if (currentView === 'input') {
    return (
      <RequestInputPage
        draftRequest={draftRequest}
        onDraftChange={setDraftRequest}
        onSubmitRequest={handleSubmitValidRequest}
        isSubmitting={isSubmitting}
        apiError={apiError}
        onClearApiError={() => setApiError('')}
        onRetry={handleRetry}
        onUseOfflineFallback={handleUseOfflineFallback}
        onGoHome={() => navigateTo('home')}
      />
    );
  }

  if (currentView === 'analyzing') {
    return (
      <AnalysisTransitionScreen
        isCompleting={isCompleting}
        apiError={apiError}
        onRetry={handleRetry}
        onUseOfflineFallback={handleUseOfflineFallback}
        onBackToEditor={() => {
          setIsSubmitting(false);
          setIsCompleting(false);
          navigateTo('input');
        }}
      />
    );
  }

  if (currentView === 'workspace') {
    return (
      <AnalysisWorkspacePage
        analysis={analysisResult}
        onEditRequest={handleEditRequest}
        onNewRequest={handleNewRequest}
        onLoadSamplePreview={handleLoadSamplePreview}
        onGoHome={() => navigateTo('home')}
      />
    );
  }

  return <HomePage onStartAnalyse={handleStartAnalyse} />;
}
