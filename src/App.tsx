/** Coquille de l'application : en-tête, thème, routage par hash. */
import { useEffect } from 'react';
import { isNotionId } from './engine/index.ts';
import { ExercisePage } from './pages/ExercisePage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { NotionPage } from './pages/NotionPage.tsx';
import { href, useContent, useRoute, useTheme } from './store/hooks.ts';

function App() {
  const route = useRoute();
  const content = useContent();
  const [theme, toggleTheme] = useTheme();

  const routeKey = route.page === 'notion' || route.page === 'exercise' ? `${route.page}/${route.id}` : route.page;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [routeKey]);

  let page;
  if (content.status === 'loading') page = <p className="muted">Chargement du contenu…</p>;
  else if (content.status === 'error') page = <p className="alert alert-error">Contenu illisible : {content.error}</p>;
  else {
    const c = content.value;
    if (route.page === 'home') page = <HomePage content={c} />;
    else if (route.page === 'notion' && isNotionId(route.id)) page = <NotionPage key={route.id} content={c} notion={route.id} />;
    else if (route.page === 'exercise') {
      const ex = c.exercises.find((e) => e.id === route.id);
      page = ex ? <ExercisePage key={ex.id} content={c} exercise={ex} /> : <NotFound />;
    } else page = <NotFound />;
  }

  return (
    <>
      <a href="#main" className="skip-link" onClick={(e) => (e.preventDefault(), document.getElementById('main')?.focus())}>
        Aller au contenu
      </a>
      <header className="site-header">
        <a href={href.home()} className="logo">
          SQL<span>honer</span>
        </a>
        <span className="tagline small">Les jointures SQL, par la pratique</span>
        <button
          type="button"
          className="btn btn-small btn-ghost theme-toggle"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'}
        >
          {theme === 'dark' ? '☀ Clair' : '☾ Sombre'}
        </button>
      </header>
      <main id="main" tabIndex={-1}>
        {page}
      </main>
    </>
  );
}

function NotFound() {
  return (
    <div>
      <h1>Page introuvable</h1>
      <p>
        <a href={href.home()}>Retour au parcours</a>
      </p>
    </div>
  );
}

export default App;
