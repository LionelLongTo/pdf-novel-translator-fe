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
    pollingRef.current = setInterval(async () => {
      try {
        const jobData = await api.getJobStatus(targetId);
        setActiveJob(jobData);
        if (onJobUpdated) {
          onJobUpdated(jobData);
        }
        if (jobData.status !== 'translating') {
          stopPolling();
        }
      } catch (err) {
        console.error('Error during polling:', err);
        stopPolling();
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
        if (jobData.status === 'translating') {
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
