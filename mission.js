const photoMission = (() => {
  const missionName = byId('mission-name');
  const missionCreate = byId('mission-create');
  const missionExport = byId('mission-export');
  const missionStatus = byId('mission-status');
  const database = new Promise((resolve, reject) => {
    const request = indexedDB.open('inspecteur-ign-mission', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('mission');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  let activeMission;
  let exporting = false;

  async function missionTransaction(update) {
    const db = await database;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('mission', update ? 'readwrite' : 'readonly');
      const storage = transaction.objectStore('mission');
      const request = storage.get('active');
      let result, failure;
      request.onsuccess = () => {
        try {
          result = update ? update(request.result) : request.result;
          if (update) storage.put(result, 'active');
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      };
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(failure || transaction.error);
    });
  }

  function updateMission(mission) {
    activeMission = mission;
    missionStatus.textContent = mission
      ? `${mission.name} · ${mission.photos.length} photo(s)`
      : 'Aucune mission ouverte.';
    missionExport.disabled = exporting || !mission?.photos.length;
  }

  missionTransaction().then(updateMission).catch(() => {
    missionStatus.textContent = 'Stockage des missions indisponible sur cet appareil.';
  });

  byId('mission-form').addEventListener('submit', async event => {
    event.preventDefault();
    const name = missionName.value.trim();
    if (!name) return;
    if (activeMission?.photos.length && !confirm('Remplacer la mission en cours ? Téléchargez son ZIP avant de la remplacer si vous souhaitez la conserver.')) return;
    const previous = activeMission;
    missionCreate.disabled = true;
    try {
      updateMission(await missionTransaction(current => {
        if (current?.id !== previous?.id || current?.photos.length !== previous?.photos.length) {
          throw new Error('La mission a changé. Actualisez la page puis réessayez.');
        }
        return {id: crypto.randomUUID(), name, photos: []};
      }));
      missionName.value = '';
    } catch (error) {
      missionStatus.textContent = error.message || 'Impossible de créer la mission.';
    } finally {
      missionCreate.disabled = false;
    }
  });

  async function addMissionPhoto(missionId, file) {
    updateMission(await missionTransaction(current => {
      if (current?.id !== missionId) throw new Error('La mission a changé.');
      current.photos.push(file);
      return current;
    }));
  }

  missionExport.addEventListener('click', async () => {
    exporting = true;
    missionExport.disabled = true;
    try {
      const mission = await missionTransaction();
      if (!mission?.photos.length) return;
      const name = mission.name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').replace(/[. ]+$/g, '') || 'Mission';
      const zip = new JSZip();
      const folder = zip.folder(`Mission-${name}`);
      for (const [index, photo] of mission.photos.entries()) {
        folder.file(`${String(index + 1).padStart(3, '0')}-${photo.name}`, photo);
      }
      const archive = await zip.generateAsync({type: 'blob'});
      const url = URL.createObjectURL(archive);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Mission-${name}.zip`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      missionStatus.textContent = 'Impossible de préparer le ZIP. Réessayez.';
    } finally {
      exporting = false;
      missionExport.disabled = !activeMission?.photos.length;
    }
  });

  return { currentId: () => activeMission?.id, addPhoto: addMissionPhoto };
})();
