import MapComponent from './components/Map/Map';
import logo from './assets/logo.svg';

const App: React.FC = () => (
  <>
    <header className="header">
      <img src={logo} alt="Oldsum – Friesisch und gut" />
    </header>
    <MapComponent />
  </>
);

export default App;
