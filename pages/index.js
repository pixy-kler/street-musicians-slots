import Head from 'next/head';
import SlotGrid from '../components/SlotGrid';

export default function Home() {
  return (
    <div>
      <Head>
        <title>Переходные челики (очередь)</title>
      </Head>
      <h1>Переходные челики (очередь)</h1>
      <SlotGrid />
    </div>
  );
}