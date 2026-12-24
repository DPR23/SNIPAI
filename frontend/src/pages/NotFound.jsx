import { Link } from 'react-router-dom';
import Message from '../components/Message';

export default function NotFound() {
  return (
    <Message title="This page doesn’t exist" action={<Link to="/" className="btn btn-dark">Go to your snippets</Link>}>
      The address may have been mistyped.
    </Message>
  );
}
