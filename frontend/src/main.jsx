import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import './library.css';
import './community.css';
import './studio.css';
import './motion.css';
import './admin.css';
import './editions.css';
import './book-dna.css';
import './reading-desk.css';
import './volume.css';
import { BrowserRouter } from 'react-router-dom';
import { SnackbarProvider } from 'notistack';
import { AuthProvider } from './context/AuthContext.jsx';
import { ReadingListProvider } from './context/ReadingListContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { SiteSettingsProvider } from './context/SiteSettingsProvider.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <ReadingListProvider>
        <ThemeProvider>
          <SnackbarProvider maxSnack={3} autoHideDuration={3000}>
            <SiteSettingsProvider><App /></SiteSettingsProvider>
          </SnackbarProvider>
        </ThemeProvider>
      </ReadingListProvider>
    </AuthProvider>
  </BrowserRouter>
);