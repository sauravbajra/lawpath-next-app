import { australiaPostService } from '../australia-post';
import type { AustraliaPostResponse } from '../australia-post';

// Mock the logger
jest.mock('../logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    logApiCall: jest.fn(),
  },
}));

describe('AustraliaPostService', () => {
  const mockLocality = {
    category: 'Delivery Area',
    id: 123,
    latitude: -37.8136,
    location: 'MELBOURNE',
    longitude: 144.9631,
    postcode: '3000',
    state: 'VIC',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('searchPostcode', () => {
    it('should successfully fetch postcode data', async () => {
      const mockResponse: AustraliaPostResponse = {
        localities: {
          locality: [mockLocality],
        },
      };

      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => mockResponse,
          text: async () => JSON.stringify(mockResponse),
        } as Response)
      );

      const result = await australiaPostService.searchPostcode({
        q: '3000',
      });

      expect(result).toEqual(mockResponse);
      expect(result.localities.locality).toHaveLength(1);
      expect(result.localities.locality[0].postcode).toBe('3000');
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('should handle state parameter', async () => {
      const mockResponse: AustraliaPostResponse = {
        localities: {
          locality: [mockLocality],
        },
      };

      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => mockResponse,
          text: async () => JSON.stringify(mockResponse),
        } as Response)
      );

      await australiaPostService.searchPostcode({
        q: '3000',
        state: 'VIC',
      });

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('q=3000'),
        expect.any(Object)
      );
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('state=VIC'),
        expect.any(Object)
      );
    });

    it('should include Authorization header', async () => {
      const mockResponse: AustraliaPostResponse = {
        localities: {
          locality: [mockLocality],
        },
      };

      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => mockResponse,
          text: async () => JSON.stringify(mockResponse),
        } as Response)
      );

      await australiaPostService.searchPostcode({ q: '3000' });

      expect(global.fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: expect.stringContaining('Bearer'),
          }),
        })
      );
    });

    it('should handle empty results', async () => {
      const mockResponse: AustraliaPostResponse = {
        localities: {
          locality: [],
        },
      };

      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => mockResponse,
          text: async () => JSON.stringify(mockResponse),
        } as Response)
      );

      const result = await australiaPostService.searchPostcode({
        q: '0000',
      });

      expect(result.localities.locality).toHaveLength(0);
    });

    it('should handle multiple localities', async () => {
      const mockResponse: AustraliaPostResponse = {
        localities: {
          locality: [
            mockLocality,
            {
              ...mockLocality,
              id: 124,
              location: 'EAST MELBOURNE',
            },
            {
              ...mockLocality,
              id: 125,
              location: 'WEST MELBOURNE',
            },
          ],
        },
      };

      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => mockResponse,
          text: async () => JSON.stringify(mockResponse),
        } as Response)
      );

      const result = await australiaPostService.searchPostcode({
        q: '3000',
      });

      expect(result.localities.locality).toHaveLength(3);
    });

    it('should throw error on API failure with status 400', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 400,
          statusText: 'Bad Request',
          text: async () => 'Invalid postcode',
        } as Response)
      );

      await expect(
        australiaPostService.searchPostcode({ q: 'invalid' })
      ).rejects.toThrow('Australia Post API error: 400 Bad Request');
    });

    it('should throw error on API failure with status 401', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 401,
          statusText: 'Unauthorized',
          text: async () => 'Invalid token',
        } as Response)
      );

      await expect(
        australiaPostService.searchPostcode({ q: '3000' })
      ).rejects.toThrow('Australia Post API error: 401 Unauthorized');
    });

    it('should throw error on API failure with status 404', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 404,
          statusText: 'Not Found',
          text: async () => 'Resource not found',
        } as Response)
      );

      await expect(
        australiaPostService.searchPostcode({ q: '3000' })
      ).rejects.toThrow('Australia Post API error: 404 Not Found');
    });

    it('should throw error on API failure with status 500', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 500,
          statusText: 'Internal Server Error',
          text: async () => 'Server error',
        } as Response)
      );

      await expect(
        australiaPostService.searchPostcode({ q: '3000' })
      ).rejects.toThrow('Australia Post API error: 500 Internal Server Error');
    });

    it('should handle network errors', async () => {
      global.fetch = jest.fn(() =>
        Promise.reject(new Error('Network error'))
      );

      await expect(
        australiaPostService.searchPostcode({ q: '3000' })
      ).rejects.toThrow('Network error');
    });

    it('should handle timeout errors', async () => {
      global.fetch = jest.fn(() =>
        Promise.reject(new Error('Request timeout'))
      );

      await expect(
        australiaPostService.searchPostcode({ q: '3000' })
      ).rejects.toThrow('Request timeout');
    });

    it('should handle malformed JSON response', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => {
            throw new Error('Invalid JSON');
          },
          text: async () => 'Not JSON',
        } as Response)
      );

      await expect(
        australiaPostService.searchPostcode({ q: '3000' })
      ).rejects.toThrow();
    });

    it('should pass traceId and correlationId to logger', async () => {
      const mockResponse: AustraliaPostResponse = {
        localities: {
          locality: [mockLocality],
        },
      };

      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => mockResponse,
          text: async () => JSON.stringify(mockResponse),
        } as Response)
      );

      const traceId = 'test-trace-id';
      const correlationId = 'test-correlation-id';

      await australiaPostService.searchPostcode(
        { q: '3000' },
        traceId,
        correlationId
      );

      // Logger should be called with traceId and correlationId
      const { logger } = require('../logger');
      expect(logger.info).toHaveBeenCalledWith(
        expect.any(String),
        expect.any(Object),
        expect.any(String),
        traceId,
        correlationId
      );
    });

    it('should measure request duration', async () => {
      const mockResponse: AustraliaPostResponse = {
        localities: {
          locality: [mockLocality],
        },
      };

      // Mock a delayed response
      global.fetch = jest.fn(
        () =>
          new Promise((resolve) => {
            setTimeout(
              () =>
                resolve({
                  ok: true,
                  status: 200,
                  json: async () => mockResponse,
                  text: async () => JSON.stringify(mockResponse),
                } as Response),
              100
            );
          })
      );

      const startTime = Date.now();
      await australiaPostService.searchPostcode({ q: '3000' });
      const endTime = Date.now();

      const duration = endTime - startTime;
      expect(duration).toBeGreaterThanOrEqual(100);

      // Logger should be called with duration
      const { logger } = require('../logger');
      expect(logger.logApiCall).toHaveBeenCalledWith(
        expect.objectContaining({
          duration: expect.any(Number),
        })
      );
    });

    it('should handle empty query parameter', async () => {
      const mockResponse: AustraliaPostResponse = {
        localities: {
          locality: [],
        },
      };

      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => mockResponse,
          text: async () => JSON.stringify(mockResponse),
        } as Response)
      );

      await australiaPostService.searchPostcode({ q: '' });

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('q='),
        expect.any(Object)
      );
    });
  });
});
