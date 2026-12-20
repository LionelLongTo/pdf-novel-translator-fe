import { useState, useEffect, useRef } from 'react';
import { api } from '../lib/api';

/**
 * Custom hook to manage active job status and polling
 */
export function useJobStatus(jobId, onJobUpdated) {
  const [activeJob, setActiveJob] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const pollingRef = useRef(null);

  const stopPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  const startPolling = (targetId) => {
    stopPolling();
    let failures = 0;
    pollingRef.current = setInterval(async () => {
      try {
        const jobData = await api.getJobStatus(targetId);
        failures = 0;
        setActiveJob(jobData);
        if (onJobUpdated) {
          onJobUpdated(jobData);
        }
        // Dừng theo dõi khi job không còn dịch, hoặc DB ghi 'translating' nhưng không có vòng dịch nào chạy
        if (jobData.status !== 'translating' || jobData.is_running === false) {
          stopPolling();
        }
      } catch (err) {
        // Mạng/server chập chờn: thử tiếp, chỉ dừng sau 5 lần lỗi liên tiếp
        failures += 1;
        console.error('Error during polling:', err);
        if (failures >= 5) stopPolling();
      }
    }, 4000);
  };

  useEffect(() => {
    if (!jobId) {
      setActiveJob(null);
      stopPolling();
      return;
    }

    const fetchJobDetails = async () => {
      setLoading(true);
      setError(null);
      try {
        const jobData = await api.getJobStatus(jobId);
        setActiveJob(jobData);
        if (jobData.status === 'translating' && jobData.is_running !== false) {
          startPolling(jobId);
        } else {
          stopPolling();
        }
      } catch (err) {
        setError(err.message || 'Không thể lấy thông tin chi tiết bản dịch.');
      } finally {
        setLoading(false);
      }
    };

    fetchJobDetails();

    return () => stopPolling();
  }, [jobId]);

  return {
    activeJob,
    setActiveJob,
    loading,
    error,
    startPolling,
    stopPolling
  };
}
