import { useEffect, useState } from 'react';
import shareImageUrl from 'virtual:share-image';

const FILE_NAME = 'oldsumer-kenkner-karte.png';

let shareImage: Promise<File> | undefined;

function loadShareImage() {
  shareImage ??= fetch(shareImageUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.blob();
    })
    .then((blob) => new File([blob], FILE_NAME, { type: 'image/png' }))
    .catch((error) => {
      shareImage = undefined; // Try again next time.
      throw error;
    });
  return shareImage;
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(url);
}

const ShareButton: React.FC = () => {
  const [isSharing, setIsSharing] = useState(false);

  // iOS only opens the share sheet right after a tap, so the image has to be there already.
  useEffect(() => {
    loadShareImage().catch(() => {});
  }, []);

  const handleShare = async () => {
    setIsSharing(true);
    try {
      const file = await loadShareImage();
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Oldsumer Kenkner Karte',
          text: 'Schau mal, hier kann man in Oldsum überall kenknern!',
          url: 'https://kenknen.oldsum.de',
        });
      } else {
        download(file);
      }
    } catch (error) {
      const wasCancelled = error instanceof DOMException && error.name === 'AbortError';
      if (!wasCancelled) console.error('Sharing failed:', error);
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <button
      type="button"
      className="share-button"
      onClick={handleShare}
      disabled={isSharing}
      title="Karte als Bild teilen"
      aria-label="Karte als Bild teilen"
    >
      {isSharing ? (
        <span className="spinner" />
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92zM18 4c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zM6 13c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm12 7.02c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1z" />
        </svg>
      )}
    </button>
  );
};

export default ShareButton;
