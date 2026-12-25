import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useParams,
} from 'react-router';
import { HomePage } from './home/HomePage';
import { RoomPage } from './room/RoomPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/r/:code" element={<RoomRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

function RoomRoute() {
  const { code = '' } = useParams();
  // 방이 바뀌면 이전 방의 상태를 남기지 않는다
  return <RoomPage key={code} code={code} />;
}
