import { useState, useEffect, useRef } from 'react';
import { api } from '../lib/api';

// Job còn cần theo dõi: đang chờ trong hàng đợi, hoặc đang dịch thật (không phải trạng thái cũ bị gián đoạn)
const isActive = (job) =>
  job.status === 'queued' || (job.status === 'translating' && job.is_running !== false);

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
        // Theo dõi tiếp khi đang dịch thật hoặc đang chờ trong hàng đợi
        if (!isActive(jobData)) {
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
        if (isActive(jobData)) {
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
