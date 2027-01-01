import Link from "next/link";

export default function BlogNotFound() {
  return (
    <main className="k-wrap k-notfound">
      <p className="k-eyebrow">404 · KANAL</p>
      <h1 className="k-notfound__title">Halaman tidak ditemukan</h1>
      <p className="k-notfound__copy">
        Artikel atau halaman yang kamu cari mungkin sudah dipindahkan atau belum diterbitkan.
      </p>
      <Link href="/" className="k-pager__btn">
        ← Kembali ke Beranda KANAL
      </Link>
    </main>
  );
}
